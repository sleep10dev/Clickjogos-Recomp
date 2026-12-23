package br.com.clickjogos.reborn;

import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Ponte dos controles na tela.
 *
 * Os jogos do catálogo rodam em iframes de outros portais, então nenhum evento
 * sintético do JavaScript alcança o jogo. A saída é entregar a tecla ao próprio
 * WebView (`dispatchKeyEvent`): o motor a encaminha ao frame que tem foco, do
 * mesmo jeito que faria com um teclado físico ou Bluetooth.
 */
@CapacitorPlugin(name = "GameKeys")
public class GameKeysPlugin extends Plugin {

    /** keydown/keyup de uma tecla lógica (DPAD_LEFT, SPACE, A, 1…). */
    @PluginMethod
    public void key(PluginCall call) {
        String name = call.getString("name", "");
        boolean down = Boolean.TRUE.equals(call.getBoolean("down", Boolean.TRUE));
        final int code = KeyEvent.keyCodeFromString("KEYCODE_" + name);
        if (name.isEmpty() || code == KeyEvent.KEYCODE_UNKNOWN) {
            call.reject("tecla desconhecida: " + name);
            return;
        }
        getActivity().runOnUiThread(() -> {
            WebView web = getBridge().getWebView();
            if (web == null) return;
            web.requestFocus();
            long now = SystemClock.uptimeMillis();
            web.dispatchKeyEvent(new KeyEvent(now, now, down ? KeyEvent.ACTION_DOWN : KeyEvent.ACTION_UP, code, 0));
        });
        call.resolve();
    }

    /** Mantém a tela ligada enquanto o jogo está aberto. */
    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", Boolean.TRUE));
        getActivity().runOnUiThread(() -> {
            if (on) {
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
        JSObject result = new JSObject();
        result.put("awake", on);
        call.resolve(result);
    }
}
