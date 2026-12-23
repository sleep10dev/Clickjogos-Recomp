package br.com.clickjogos.reborn;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // O plugin precisa existir antes da ponte ser criada.
        registerPlugin(GameKeysPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        installBackNavigation();
    }

    /**
     * Botão "voltar" do Android: sai da tela cheia, fecha o menu, volta uma rota
     * e só fecha o app quando não há mais para onde voltar. A decisão fica na
     * interface (window.__cjBack), que conhece o histórico do roteador.
     */
    private void installBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge() != null ? getBridge().getWebView() : null;
                if (web == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    return;
                }
                web.evaluateJavascript(
                    "(function(){try{return window.__cjBack?window.__cjBack()===true:false}catch(e){return false}})()",
                    value -> {
                        if (!"true".equals(value)) {
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                        }
                    }
                );
            }
        });
    }
}
