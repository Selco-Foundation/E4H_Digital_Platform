package org.egov.rms.util;

import org.egov.rms.model.Alert;

/**
 * Single source for how RMS alerts translate into IM incident types and sub-types when tickets are created.
 */
public final class IncidentTypeMapper {

    private IncidentTypeMapper() {
    }

    public static String toIncidentType(Alert.AlertType alertType) {
        switch (alertType) {
            case PANEL:
                return "PANEL";
            case INVERTER:
                return "INVERTER";
            case BATTERY:
                return "BATTERY";
            case GRID:
                return "GRID";
            default:
                return "GIPB";
        }
    }

    public static String toIncidentSubType(Alert.AlertSubType alertSubType) {
        switch (alertSubType) {
            case LOW_GENERATION:
                return "RunningOnGrid";
            case SHUTDOWN:
                return "ShutdownInverter";
            case HIGH_VOLTAGE:
                return "VoltageInverter";
            case BURNT_DISCONNECTED:
                return "BatteryDisconnected";
            case DEEP_DISCHARGING:
                return "DeepDischarge";
            case OVERCHARGING:
                return "Overcharge";
            case VOLTAGE_VARIATION_REVERSE:
                return "ReverseVoltage";
            case VOLTAGE_VARIATION_HIGH:
                return "HighVoltage";
            default:
                return "RMS Data Alert";
        }
    }
}
