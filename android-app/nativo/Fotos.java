package mx.tiendascomunidad.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Shader;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

// Fotos del equipo para los avisos del chat: se bajan del directorio una vez al día y se guardan en el celular.
public class Fotos {
    static File dir(Context c) { File d = new File(c.getCacheDir(), "tc_fotos"); d.mkdirs(); return d; }

    static synchronized void actualizar(Context c) {
        File idx = new File(dir(c), "nombres.json");
        if (idx.exists() && System.currentTimeMillis() - idx.lastModified() < 24L * 3600 * 1000) return;
        try {
            String tk = Fs.token(c);
            String r = Fs.pedir("https://firestore.googleapis.com/v1/" + Fs.DOCS + "directorio?pageSize=300&mask.fieldPaths=nombre&mask.fieldPaths=foto", "GET", tk, null, null);
            JSONArray docs = new JSONObject(r).optJSONArray("documents");
            JSONObject nombres = new JSONObject();
            if (docs != null) for (int i = 0; i < docs.length(); i++) {
                JSONObject d = docs.getJSONObject(i), f = d.optJSONObject("fields");
                String uid = d.getString("name"); uid = uid.substring(uid.lastIndexOf('/') + 1);
                String nombre = f == null ? "" : f.optJSONObject("nombre") == null ? "" : f.getJSONObject("nombre").optString("stringValue", "");
                String foto = f == null ? "" : f.optJSONObject("foto") == null ? "" : f.getJSONObject("foto").optString("stringValue", "");
                nombres.put(uid, nombre);
                File png = new File(dir(c), uid + ".png");
                int coma = foto.indexOf(',');
                if (foto.startsWith("data:image") && coma > 0) {
                    byte[] b = Base64.decode(foto.substring(coma + 1), Base64.DEFAULT);
                    Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length);
                    if (bm != null) try (FileOutputStream o = new FileOutputStream(png)) { redonda(bm).compress(Bitmap.CompressFormat.PNG, 100, o); }
                } else if (png.exists()) png.delete();
            }
            try (FileOutputStream o = new FileOutputStream(idx)) { o.write(nombres.toString().getBytes(StandardCharsets.UTF_8)); }
        } catch (Exception e) { /* sin señal o sin sesión: sin foto */ }
    }

    static Bitmap redonda(Bitmap src) {
        int t = Math.min(src.getWidth(), src.getHeight());
        Bitmap cuadro = Bitmap.createBitmap(src, (src.getWidth() - t) / 2, (src.getHeight() - t) / 2, t, t);
        Bitmap chica = Bitmap.createScaledBitmap(cuadro, 192, 192, true);
        Bitmap out = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setShader(new BitmapShader(chica, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(out).drawCircle(96, 96, 96, p);
        return out;
    }

    // busca la foto por nombre: completo (chats 1 a 1) o primer nombre (grupos)
    static Bitmap de(Context c, String nombre) {
        if (nombre == null || nombre.isEmpty()) return null;
        try {
            actualizar(c);
            File idx = new File(dir(c), "nombres.json"); if (!idx.exists()) return null;
            byte[] raw = new byte[(int) idx.length()];
            try (java.io.FileInputStream in = new java.io.FileInputStream(idx)) { int k = 0, n; while (k < raw.length && (n = in.read(raw, k, raw.length - k)) > 0) k += n; }
            JSONObject m = new JSONObject(new String(raw, StandardCharsets.UTF_8));
            String elegido = null; int coinciden = 0;
            java.util.Iterator<String> it = m.keys();
            while (it.hasNext()) {
                String uid = it.next(), n = m.optString(uid, "");
                if (n.equalsIgnoreCase(nombre)) { elegido = uid; coinciden = 1; break; }
                String primero = n.split(" ")[0];
                if (primero.equalsIgnoreCase(nombre)) { elegido = uid; coinciden++; }
            }
            if (elegido == null || coinciden != 1) return null;
            File png = new File(dir(c), elegido + ".png");
            return png.exists() ? BitmapFactory.decodeFile(png.getAbsolutePath()) : null;
        } catch (Exception e) { return null; }
    }
}
