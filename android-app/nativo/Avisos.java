package mx.tiendascomunidad.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationChannelGroup;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import org.json.JSONArray;
import org.json.JSONObject;

// Avisos de la app: chats agrupados (estilo conversación, con Responder y Marcar como leído),
// un canal de Android por chat (para elegir su sonido) y canales para listas y avisos del trabajo.
public class Avisos {
    static final String PREFS = "tc_avisos";
    static final String GRUPO_CHATS = "tc_chats";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static int idChat(String cid) { return 1000 + Math.abs(cid.hashCode() % 900000); }

    static void canales(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannelGroup(new NotificationChannelGroup("g_chats", "Chats"));
        nm.createNotificationChannelGroup(new NotificationChannelGroup("g_trabajo", "Trabajo"));
        crear(nm, "mensajes", "Mensajes (general)", "Sonido de los chats que no tienen uno propio", "g_chats");
        crear(nm, "listas", "Listas nuevas", "Cuando te mandan una lista", "g_trabajo");
        crear(nm, "sinavance", "Listas sin avance", "Avisos al encargado", "g_trabajo");
        crear(nm, "avisos", "Avisos del trabajo", "Otros avisos de la app", "g_trabajo");
        if (nm.getNotificationChannel("llamadas_tc") == null) {
            NotificationChannel ch = new NotificationChannel("llamadas_tc", "Llamadas", NotificationManager.IMPORTANCE_HIGH);
            android.media.AudioAttributes aa = new android.media.AudioAttributes.Builder()
                .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            ch.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE), aa);
            ch.enableVibration(true); ch.setVibrationPattern(new long[]{0, 900, 700, 900, 700});
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); ch.setDescription("Llamadas de voz y video del equipo");
            nm.createNotificationChannel(ch);
        }
    }
    static void crear(NotificationManager nm, String id, String nombre, String desc, String grupo) {
        if (Build.VERSION.SDK_INT < 26 || nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, nombre, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(desc); ch.enableVibration(true); ch.setShowBadge(true);
        if (grupo != null) ch.setGroup(grupo);
        nm.createNotificationChannel(ch);
    }
    // canal propio de cada chat: así en Android se le puede poner un sonido distinto
    static String canalChat(Context c, String cid, String nombre) {
        String id = "chat_" + cid;
        if (Build.VERSION.SDK_INT >= 26) {
            canales(c);
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            NotificationChannel ch = nm.getNotificationChannel(id);
            if (ch == null) crear(nm, id, nombre == null || nombre.isEmpty() ? "Chat" : nombre, "Mensajes de este chat", "g_chats");
            else if (nombre != null && !nombre.isEmpty() && !nombre.contentEquals(ch.getName())) { ch.setName(nombre); nm.createNotificationChannel(ch); }
        }
        return id;
    }

    static PendingIntent abrir(Context c, String url, int req) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra("tc_url", url == null ? "" : url);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // aviso que llega del servidor (datos: title, body, url, tag)
    static void mostrar(Context c, String title, String body, String url, String tag) {
        if (body == null) body = "";
        if (body.startsWith("📞 Te está llamando") || body.startsWith("📹 Te está haciendo")) return;   // la llamada ya suena aparte
        canales(c);
        if (tag != null && tag.startsWith("chat-")) { final String cid = tag.substring(5); try { Fs.entregado(c, cid); } catch (Exception e) { } chat(c, cid, title, body, url, false); return; }
        String canal = tag != null && tag.startsWith("sinav-") ? "sinavance" : (url != null && url.contains("lista") ? "listas" : "avisos");
        boolean ocultar = prefs(c).getBoolean("ocultar", false);
        NotificationCompat.Builder nb = new NotificationCompat.Builder(c, canal)
            .setSmallIcon(R.drawable.tc_aviso).setColor(0xFF011B51)
            .setContentTitle(title).setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(abrir(c, url, (tag == null ? title : tag).hashCode()));
        if (ocultar) nb.setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(
            new NotificationCompat.Builder(c, canal).setSmallIcon(R.drawable.tc_aviso).setContentTitle("Tiendas Comunidad").setContentText("Nuevo aviso").build());
        c.getSystemService(NotificationManager.class).notify(tag == null ? "aviso" : tag, 1, nb.build());
    }

    // mensajes de un chat juntos (estilo conversación). propio = lo que contesté desde el aviso
    static void chat(Context c, String cid, String title, String body, String url, boolean propio) {
        SharedPreferences p = prefs(c);
        JSONArray h;
        try { h = new JSONArray(p.getString("h_" + cid, "[]")); } catch (Exception e) { h = new JSONArray(); }
        String quien = title, texto = body;
        boolean grupo = p.getBoolean("g_" + cid, false);
        int dp = body.indexOf(": ");
        if (!propio && dp > 0 && dp <= 30 && !body.substring(0, dp).contains(" ") && body.length() > dp + 2) {   // en grupos llega "Nombre: mensaje"
            grupo = true; quien = body.substring(0, dp); texto = body.substring(dp + 2);
        }
        if (!propio && title != null && !title.isEmpty()) p.edit().putString("t_" + cid, title).putBoolean("g_" + cid, grupo).apply();
        String nombreChat = p.getString("t_" + cid, title == null ? "Chat" : title);
        try { JSONObject m = new JSONObject(); m.put("q", propio ? "" : quien); m.put("t", texto); m.put("ts", System.currentTimeMillis()); h.put(m); } catch (Exception e) {}
        while (h.length() > 8) h.remove(0);
        int nuevos = p.getInt("n_" + cid, 0) + (propio ? 0 : 1);
        if (propio) nuevos = 0;
        p.edit().putString("h_" + cid, h.toString()).putInt("n_" + cid, nuevos).apply();
        if (url == null || url.isEmpty()) url = "./#chat=" + cid;
        String canal = canalChat(c, cid, nombreChat);
        Person yo = new Person.Builder().setName("Tú").build();
        NotificationCompat.MessagingStyle st = new NotificationCompat.MessagingStyle(yo);
        if (grupo) { st.setConversationTitle(nombreChat); st.setGroupConversation(true); }
        for (int k = 0; k < h.length(); k++) {
            JSONObject m = h.optJSONObject(k); if (m == null) continue;
            String q = m.optString("q", "");
            Person per = null;
            if (!q.isEmpty()) {
                Person.Builder pb = new Person.Builder().setName(q).setKey(q);
                android.graphics.Bitmap f = Fotos.de(c, grupo ? q : nombreChat);
                if (f != null) pb.setIcon(androidx.core.graphics.drawable.IconCompat.createWithBitmap(f));
                per = pb.build();
            }
            st.addMessage(new NotificationCompat.MessagingStyle.Message(m.optString("t", ""), m.optLong("ts", 0), per));
        }
        int id = idChat(cid);
        Intent ir = new Intent(c, AccionReceiver.class).setAction("tc.RESPONDER").putExtra("cid", cid);
        PendingIntent piR = PendingIntent.getBroadcast(c, id, ir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        RemoteInput ri = new RemoteInput.Builder("texto").setLabel("Escribe un mensaje").build();
        NotificationCompat.Action responder = new NotificationCompat.Action.Builder(android.R.drawable.ic_menu_send, "Responder", piR)
            .addRemoteInput(ri).setAllowGeneratedReplies(true).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).build();
        Intent il = new Intent(c, AccionReceiver.class).setAction("tc.LEIDO").putExtra("cid", cid);
        PendingIntent piL = PendingIntent.getBroadcast(c, id + 1, il, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Action leido = new NotificationCompat.Action.Builder(android.R.drawable.ic_menu_view, "Marcar como leído", piL)
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ).setShowsUserInterface(false).build();
        boolean ocultar = p.getBoolean("ocultar", false);
        NotificationCompat.Builder nb = new NotificationCompat.Builder(c, canal)
            .setSmallIcon(R.drawable.tc_aviso).setColor(0xFF011B51)
            .setStyle(st).setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setContentTitle(nombreChat).setContentText(texto)
            .setNumber(nuevos).setGroup(GRUPO_CHATS)
            .setLargeIcon(grupo ? null : Fotos.de(c, nombreChat))
            .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setOnlyAlertOnce(propio)
            .setContentIntent(abrir(c, url, id + 2))
            .addAction(responder).addAction(leido);
        if (ocultar) nb.setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(
            new NotificationCompat.Builder(c, canal).setSmallIcon(R.drawable.tc_aviso).setContentTitle("Tiendas Comunidad")
                .setContentText(nuevos > 1 ? nuevos + " mensajes nuevos" : "Nuevo mensaje").build());
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.notify(id, nb.build());
        // resumen del grupo (para que los chats salgan juntos)
        Notification resumen = new NotificationCompat.Builder(c, "mensajes").setSmallIcon(R.drawable.tc_aviso).setColor(0xFF011B51)
            .setContentTitle("Tiendas Comunidad").setContentText("Mensajes nuevos").setGroup(GRUPO_CHATS).setGroupSummary(true)
            .setAutoCancel(true).setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN).build();
        nm.notify(999, resumen);
    }

    // el chat se abrió o se marcó como leído: se quita su aviso y su historial
    static void limpiar(Context c, String cid) {
        prefs(c).edit().remove("h_" + cid).remove("n_" + cid).apply();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(idChat(cid));
        boolean quedan = false;
        if (Build.VERSION.SDK_INT >= 23) for (android.service.notification.StatusBarNotification s : nm.getActiveNotifications())
            if (s.getId() != 999 && GRUPO_CHATS.equals(s.getNotification().getGroup())) quedan = true;
        if (!quedan) nm.cancel(999);
    }
}
