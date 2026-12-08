package mx.tiendascomunidad.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import androidx.core.app.RemoteInput;

// Botones del aviso de un chat: Responder y Marcar como leído.
public class AccionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        final String cid = i.getStringExtra("cid");
        if (cid == null) return;
        final PendingResult pr = goAsync();
        final Context app = c.getApplicationContext();
        if ("tc.RESPONDER".equals(i.getAction())) {
            Bundle b = RemoteInput.getResultsFromIntent(i);
            final String texto = b == null ? null : String.valueOf(b.getCharSequence("texto", ""));
            if (texto == null || texto.trim().isEmpty()) { pr.finish(); return; }
            new Thread(() -> {
                try {
                    Fs.enviar(app, cid, texto.trim());
                    Avisos.chat(app, cid, null, texto.trim(), null, true);   // se ve en el aviso como "Tú"
                } catch (Exception e) {
                    Avisos.chat(app, cid, null, "⚠ No se mandó: " + texto.trim() + " (abre la app)", null, true);
                } finally { pr.finish(); }
            }).start();
        } else if ("tc.LEIDO".equals(i.getAction())) {
            Avisos.limpiar(app, cid);
            new Thread(() -> { try { Fs.leer(app, cid); } catch (Exception e) {} finally { pr.finish(); } }).start();
        } else pr.finish();
    }
}
