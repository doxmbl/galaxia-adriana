package com.galaxia.docs;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setIntent(normalize(getIntent()));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(normalize(intent));
    }

    /**
     * La parte web solo entiende enlaces (VIEW + URI). Aquí se llevan a esa forma los archivos
     * compartidos, el texto compartido y el texto seleccionado en otras apps (para traducirlo).
     */
    private Intent normalize(Intent intent) {
        if (intent == null) return null;
        String action = intent.getAction();
        Uri data = null;
        try {
            if (Intent.ACTION_SEND.equals(action)) {
                Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                data = stream != null ? withName(stream) : translateUri(text);
            } else if (Intent.ACTION_PROCESS_TEXT.equals(action)) {
                data = translateUri(intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT));
            } else if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null && "content".equals(intent.getData().getScheme())) {
                data = withName(intent.getData());
            }
        } catch (RuntimeException e) {
            return intent; // intent mal formado: se deja como llegó
        }
        if (data == null) return intent;
        Intent out = new Intent(intent);
        out.setAction(Intent.ACTION_VIEW);
        out.setDataAndType(data, intent.getType());
        return out;
    }

    private Uri translateUri(CharSequence text) {
        if (text == null || text.length() == 0) return null;
        String t = text.toString();
        if (t.length() > 20000) t = t.substring(0, 20000);
        return new Uri.Builder().scheme("galaxiadocs").authority("traducir").appendQueryParameter("texto", t).build();
    }

    /** Añade el nombre real del archivo como fragmento (#nombre): los content:// no lo llevan. */
    private Uri withName(Uri uri) {
        if (!"content".equals(uri.getScheme())) return uri;
        try (Cursor c = getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) return uri.buildUpon().fragment(c.getString(0)).build();
        } catch (RuntimeException e) {
            return uri;
        }
        return uri;
    }
}
