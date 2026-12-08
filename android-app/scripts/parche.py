# Ajustes al proyecto de Android que genera Capacitor (se corre en GitHub Actions después de "npx cap add android").
import re, pathlib
A = pathlib.Path('android/app/src/main')
man = A / 'AndroidManifest.xml'
s = man.read_text()
permisos = ['CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'POST_NOTIFICATIONS', 'VIBRATE', 'WAKE_LOCK',
            'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_NETWORK_STATE']
for p in permisos:
    linea = f'<uses-permission android:name="android.permission.{p}" />'
    if linea not in s:
        s = s.replace('</manifest>', f'    {linea}\n</manifest>')
for f in ['android.hardware.camera', 'android.hardware.microphone', 'android.hardware.location']:
    linea = f'<uses-feature android:name="{f}" android:required="false" />'
    if linea not in s:
        s = s.replace('</manifest>', f'    {linea}\n</manifest>')
# el teclado encoge la app (sin tapar la barra de escribir)
s = re.sub(r'android:windowSoftInputMode="[^"]*"', '', s)
s = s.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:windowSoftInputMode="adjustResize"', 1)
man.write_text(s)
# color de la ventana detrás de la app: claro u oscuro según el celular (así no se ve un hueco blanco al abrir el teclado)
for carpeta, color in (('values', '#EEF0F3'), ('values-night', '#1F2023')):
    d = A / 'res' / carpeta; d.mkdir(parents=True, exist_ok=True)
    (d / 'tc_colores.xml').write_text(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="tc_fondo_ventana">{color}</color>\n</resources>\n')
est = A / 'res' / 'values' / 'styles.xml'
e = est.read_text()
e = re.sub(r'(<style name="AppTheme.NoActionBar"[^>]*>)', r'\1\n        <item name="android:windowBackground">@color/tc_fondo_ventana</item>', e, count=1)
est.write_text(e)
# Firebase (avisos nativos) y el servicio de llamadas entrantes
import shutil
shutil.copy('google-services.json', 'android/app/google-services.json')
java = A / 'java' / 'mx' / 'tiendascomunidad' / 'app'
java.mkdir(parents=True, exist_ok=True)
for f in ['LlamadaService', 'Avisos', 'Fs', 'Fotos', 'AccionReceiver', 'TcPlugin', 'MainActivity']:
    shutil.copy(f'nativo/{f}.java', java / f'{f}.java')
dr = A / 'res' / 'drawable'; dr.mkdir(parents=True, exist_ok=True)
shutil.copy('nativo/tc_aviso.xml', dr / 'tc_aviso.xml')
s = man.read_text()
if 'xmlns:tools' not in s:
    s = s.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android"', '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"', 1)
servicio = '''        <service android:name="com.capacitorjs.plugins.pushnotifications.MessagingService" tools:node="remove" />
        <service android:name=".LlamadaService" android:exported="false">
            <intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT" /></intent-filter>
        </service>
        <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="mensajes" />
        <meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode_ui" />
        <receiver android:name=".AccionReceiver" android:exported="false" />
'''
if 'LlamadaService' not in s:
    s = s.replace('</application>', servicio + '    </application>', 1)
# compartir hacia la app (fotos, videos, archivos, texto) y abrir enlaces de listas en la app
filtros = '''            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/*" />
                <data android:mimeType="video/*" />
                <data android:mimeType="application/*" />
                <data android:mimeType="text/plain" />
            </intent-filter>
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="tiendas-comunidad.github.io" android:pathPrefix="/devoluciones-tc" />
            </intent-filter>
'''
if 'android.intent.action.SEND' not in s:
    s = s.replace('</activity>', filtros + '        </activity>', 1)
for p in ['USE_FULL_SCREEN_INTENT', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS']:
    linea = f'<uses-permission android:name="android.permission.{p}" />'
    if linea not in s:
        s = s.replace('</manifest>', f'    {linea}\n</manifest>')
man.write_text(s)
# el servicio de llamadas usa Firebase Messaging directamente
bg = pathlib.Path('android/app/build.gradle')
g = bg.read_text()
if 'tc-firebase-messaging' not in g:
    g += '''
// tc-firebase-messaging
dependencies {
    implementation "com.google.firebase:firebase-messaging:${rootProject.ext.has('firebaseMessagingVersion') ? rootProject.ext.firebaseMessagingVersion : '24.1.0'}"
}
'''
    bg.write_text(g)
print('parche listo')
