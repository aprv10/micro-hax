package com.formation.team;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FormationDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
