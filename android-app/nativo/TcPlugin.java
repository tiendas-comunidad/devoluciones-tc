package mx.tiendascomunidad.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;

// Puente entre la app web y Android: sesión para responder desde avisos, sonidos por chat,
// ahorro de batería, archivos compartidos hacia la app y enlaces/avisos que abren una pantalla.
@CapacitorPlugin(name = "Tc")
public class TcPlugin extends Plugin {
    private String urlPendiente = null;
    private JSArray compartidos = null;

    @Override
    public void load() { revisar(getActivity().getIntent()); Avisos.canales(getContext()); }

    @Override
    protected void handleOnNewIntent(Intent i) { super.handleOnNewIntent(i); revisar(i); }

    private void revisar(Intent i) {
        if (i == null) return;
        String u = i.getStringExtra("tc_url");
        if (u != null && !u.isEmpty()) { urlPendiente = u; i.removeExtra("tc_url"); JSObject o = new JSObject(); o.put("url", u); notifyListeners("abrir", o, true); }
        if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) { urlPendiente = i.getData().toString(); JSObject o = new JSObject(); o.put("url", urlPendiente); notifyListeners("abrir", o, true); i.setAction(null); }
        if (Intent.ACTION_SEND.equals(i.getAction()) || Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
            JSArray arr = new JSArray();
            String texto = i.getStringExtra(Intent.EXTRA_TEXT);
            ArrayList<Uri> uris = new ArrayList<>();
            if (Intent.ACTION_SEND.equals(i.getAction())) { Uri u1 = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u1 != null) uris.add(u1); }
            else { ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) uris.addAll(l); }
            for (Uri x : uris) { JSObject f = leer(x); if (f != null) arr.put(f); if (arr.length() >= 10) break; }
            if (texto != null && !texto.isEmpty()) { JSObject t = new JSObject(); t.put("texto", texto); arr.put(t); }
            i.setAction(null);
            if (arr.length() > 0) { compartidos = arr; JSObject o = new JSObject(); o.put("archivos", arr); notifyListeners("compartido", o, true); }
        }
    }

    private JSObject leer(Uri u) {
        try {
            Context c = getContext();
            String nombre = "archivo", tipo = c.getContentResolver().getType(u);
            try (Cursor cu = c.getContentResolver().query(u, null, null, null, null)) {
                if (cu != null && cu.moveToFirst()) { int k = cu.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (k >= 0) nombre = cu.getString(k); }
            }
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            try (InputStream in = c.getContentResolver().openInputStream(u)) {
                byte[] buf = new byte[16384]; int n; long tot = 0;
                while ((n = in.read(buf)) > 0) { bo.write(buf, 0, n); tot += n; if (tot > 20L * 1024 * 1024) return null; }
            }
            JSObject f = new JSObject();
            f.put("nombre", nombre); f.put("tipo", tipo == null ? "application/octet-stream" : tipo);
            f.put("datos", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
            return f;
        } catch (Exception e) { return null; }
    }

    // Colores de las barras de Android (arriba y abajo) para que sigan el tema y el modo de la app
    @PluginMethod
    public void barras(PluginCall call) {
        final String nav = call.getString("nav"), est = call.getString("estado");
        final boolean navClara = Boolean.TRUE.equals(call.getBoolean("navClara", false)), estClara = Boolean.TRUE.equals(call.getBoolean("estClara", false));
        getActivity().runOnUiThread(() -> {
            try {
                android.view.Window w = getActivity().getWindow();
                if (nav != null) { int c = android.graphics.Color.parseColor(nav); w.setNavigationBarColor(c); w.getDecorView().setBackgroundColor(c); }
                if (est != null) w.setStatusBarColor(android.graphics.Color.parseColor(est));
                if (Build.VERSION.SDK_INT >= 29) { w.setNavigationBarContrastEnforced(false); w.setStatusBarContrastEnforced(false); }
                androidx.core.view.WindowInsetsControllerCompat ic = new androidx.core.view.WindowInsetsControllerCompat(w, w.getDecorView());
                ic.setAppearanceLightNavigationBars(navClara); ic.setAppearanceLightStatusBars(estClara);
            } catch (Exception e) { }
            call.resolve();
        });
    }

    @PluginMethod
    public void pendiente(PluginCall call) {
        JSObject o = new JSObject();
        if (urlPendiente != null) o.put("url", urlPendiente);
        if (compartidos != null) o.put("archivos", compartidos);
        urlPendiente = null; compartidos = null;
        call.resolve(o);
    }

    @PluginMethod
    public void guardarSesion(PluginCall call) {
        Avisos.prefs(getContext()).edit()
            .putString("refresh", call.getString("refresh", ""))
            .putString("uid", call.getString("uid", ""))
            .putString("nombre", call.getString("nombre", "")).apply();
        call.resolve();
    }

    @PluginMethod
    public void cerrarSesion(PluginCall call) {
        Avisos.prefs(getContext()).edit().clear().apply();
        getContext().getSystemService(NotificationManager.class).cancelAll();
        call.resolve();
    }

    @PluginMethod
    public void ajustes(PluginCall call) {
        if (call.getBoolean("ocultar") != null) Avisos.prefs(getContext()).edit().putBoolean("ocultar", call.getBoolean("ocultar", false)).apply();
        JSObject o = new JSObject(); o.put("ocultar", Avisos.prefs(getContext()).getBoolean("ocultar", false));
        call.resolve(o);
    }

    @PluginMethod
    public void limpiarChat(PluginCall call) {
        String cid = call.getString("cid");
        if (cid != null) Avisos.limpiar(getContext(), cid);
        call.resolve();
    }

    // abre los ajustes de sonido de Android: de un chat (cid) o de un tipo de aviso (canal)
    @PluginMethod
    public void abrirSonido(PluginCall call) {
        Context c = getContext();
        String cid = call.getString("cid"), canal = call.getString("canal", "mensajes");
        if (cid != null) canal = Avisos.canalChat(c, cid, call.getString("nombre", "Chat"));
        else Avisos.canales(c);
        Intent i;
        if (Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
            i.putExtra(Settings.EXTRA_CHANNEL_ID, canal);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void bateria(PluginCall call) {
        Context c = getContext();
        PowerManager pm = c.getSystemService(PowerManager.class);
        JSObject o = new JSObject();
        o.put("libre", Build.VERSION.SDK_INT < 23 || pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        o.put("marca", Build.MANUFACTURER);
        call.resolve(o);
    }

    @PluginMethod
    public void pedirBateria(PluginCall call) {
        Context c = getContext();
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        } catch (Exception e) {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void ajustesApp(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
        call.resolve();
    }
}
