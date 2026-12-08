package mx.tiendascomunidad.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

// Recibe los avisos de Firebase. Las llamadas entrantes suenan con el timbre del celular y salen en pantalla
// completa aunque la app esté cerrada; lo demás lo maneja el plugin de Capacitor como siempre.
public class LlamadaService extends com.capacitorjs.plugins.pushnotifications.MessagingService {
    static final int ID_LLAMADA = 7301;
    static final String CANAL = "llamadas_tc";

    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        String tipo = d.get("tipo");
        if ("llamada".equals(tipo)) { mostrarLlamada(d); return; }
        if ("llamada-fin".equals(tipo)) { getSystemService(NotificationManager.class).cancel(ID_LLAMADA); return; }
        super.onMessageReceived(m);
    }

    private void mostrarLlamada(Map<String, String> d) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        String nombre = d.get("nombre") != null ? d.get("nombre") : "Tiendas Comunidad";
        boolean video = "1".equals(d.get("video"));
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Llamadas", NotificationManager.IMPORTANCE_HIGH);
            Uri tono = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            AudioAttributes aa = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            ch.setSound(tono, aa);
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 900, 700, 900, 700});
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setDescription("Llamadas de voz y video del equipo");
            nm.createNotificationChannel(ch);
        }
        Intent abrir = new Intent(this, MainActivity.class);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 7, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder nb = new NotificationCompat.Builder(this, CANAL)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle(nombre)
            .setContentText(video ? "Videollamada entrante" : "Llamada entrante")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(true)
            .setTimeoutAfter(45000)
            .setFullScreenIntent(pi, true)
            .setContentIntent(pi)
            .addAction(android.R.drawable.sym_action_call, "Contestar", pi);
        Notification n = nb.build();
        n.flags |= Notification.FLAG_INSISTENT;   // el timbre se repite hasta contestar o colgar
        nm.notify(ID_LLAMADA, n);
    }
}
