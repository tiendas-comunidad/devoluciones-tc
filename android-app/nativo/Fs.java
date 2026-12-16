package mx.tiendascomunidad.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

// Responder y marcar como leído desde el aviso, sin abrir la app: usa la sesión guardada por la app
// (Firebase) y escribe directo en la base de datos, con las mismas reglas de seguridad.
public class Fs {
    static final String PROYECTO = "devoluciones-tc";
    static final String API_KEY = "AIzaSyBrkQheay8sc8QnI5SR-RMR-z-qF1urXJk";
    static final String AVISOS = "https://devoluciones-avisos.aduanitatiendascomunidad.workers.dev";
    static final String DOCS = "projects/" + PROYECTO + "/databases/(default)/documents/";

    static String pedir(String url, String metodo, String token, String cuerpo, String tipo) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setRequestMethod(metodo); h.setConnectTimeout(15000); h.setReadTimeout(20000);
        h.setRequestProperty("Referer", "https://localhost/"); // la llave de Firebase solo acepta sitios permitidos
        if (token != null) h.setRequestProperty("Authorization", "Bearer " + token);
        if (cuerpo != null) {
            h.setDoOutput(true); h.setRequestProperty("Content-Type", tipo);
            try (OutputStream o = h.getOutputStream()) { o.write(cuerpo.getBytes(StandardCharsets.UTF_8)); }
        }
        int st = h.getResponseCode();
        InputStream in = st < 400 ? h.getInputStream() : h.getErrorStream();
        String r = "";
        if (in != null) { java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); r = new String(bo.toByteArray(), StandardCharsets.UTF_8); }
        if (st >= 400) throw new Exception("HTTP " + st + " " + r);
        return r;
    }

    static String token(Context c) throws Exception {
        SharedPreferences p = Avisos.prefs(c);
        String rt = p.getString("refresh", "");
        if (rt.isEmpty()) throw new Exception("sin sesión");
        String r = pedir("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, "POST", null,
            "grant_type=refresh_token&refresh_token=" + java.net.URLEncoder.encode(rt, "UTF-8"), "application/x-www-form-urlencoded");
        JSONObject j = new JSONObject(r);
        if (j.has("refresh_token")) p.edit().putString("refresh", j.getString("refresh_token")).apply();
        return j.getString("id_token");
    }

    static JSONObject str(String v) throws Exception { return new JSONObject().put("stringValue", v); }
    static JSONObject ahora(String campo) throws Exception { return new JSONObject().put("fieldPath", campo).put("setToServerValue", "REQUEST_TIME"); }

    static void enviar(Context c, String cid, String texto) throws Exception {
        SharedPreferences p = Avisos.prefs(c);
        String uid = p.getString("uid", ""), nombre = p.getString("nombre", "");
        String tk = token(c);
        String mid = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        JSONObject msg = new JSONObject()
            .put("update", new JSONObject().put("name", DOCS + "chats/" + cid + "/msgs/" + mid)
                .put("fields", new JSONObject().put("de", str(uid)).put("deNombre", str(nombre)).put("texto", str(texto))))
            .put("currentDocument", new JSONObject().put("exists", false))
            .put("updateTransforms", new JSONArray().put(ahora("t")));
        String corto = texto.length() > 120 ? texto.substring(0, 120) : texto;
        JSONObject chat = new JSONObject()
            .put("update", new JSONObject().put("name", DOCS + "chats/" + cid)
                .put("fields", new JSONObject().put("ult", new JSONObject().put("mapValue", new JSONObject().put("fields",
                    new JSONObject().put("texto", str(corto)).put("de", str(uid)).put("deNombre", str(nombre)))))))
            .put("updateMask", new JSONObject().put("fieldPaths", new JSONArray().put("ult.texto").put("ult.de").put("ult.deNombre")))
            .put("updateTransforms", new JSONArray().put(ahora("ult.t")).put(ahora("leido.`" + uid + "`"))
                .put(new JSONObject().put("fieldPath", "n").put("increment", new JSONObject().put("integerValue", "1"))));
        pedir("https://firestore.googleapis.com/v1/" + DOCS.substring(0, DOCS.length() - 1) + ":commit", "POST", tk,
            new JSONObject().put("writes", new JSONArray().put(msg).put(chat)).toString(), "application/json");
        try {   // avisa a los demás del chat
            pedir(AVISOS + "/mensaje", "POST", tk, new JSONObject().put("cid", cid).put("texto", corto).put("nombre", nombre).toString(), "application/json");
        } catch (Exception e) {}
    }

    // doble palomita gris: el mensaje ya llegó a este celular (aunque la app esté cerrada)
    static void entregado(Context c, String cid) throws Exception {
        String uid = Avisos.prefs(c).getString("uid", ""); if (uid.isEmpty()) return;
        String tk = token(c);
        JSONObject w = new JSONObject()
            .put("transform", new JSONObject().put("document", DOCS + "chats/" + cid).put("fieldTransforms", new JSONArray().put(ahora("ent.`" + uid + "`"))));
        pedir("https://firestore.googleapis.com/v1/" + DOCS.substring(0, DOCS.length() - 1) + ":commit", "POST", tk,
            new JSONObject().put("writes", new JSONArray().put(w)).toString(), "application/json");
    }
    static void leer(Context c, String cid) throws Exception {
        String uid = Avisos.prefs(c).getString("uid", "");
        String tk = token(c);
        JSONObject w = new JSONObject()
            .put("update", new JSONObject().put("name", DOCS + "chats/" + cid).put("fields", new JSONObject()))
            .put("updateMask", new JSONObject().put("fieldPaths", new JSONArray().put("nl.`" + uid + "`")))
            .put("updateTransforms", new JSONArray().put(ahora("leido.`" + uid + "`")));
        pedir("https://firestore.googleapis.com/v1/" + DOCS.substring(0, DOCS.length() - 1) + ":commit", "POST", tk,
            new JSONObject().put("writes", new JSONArray().put(w)).toString(), "application/json");
    }
}
