package org.egov.asset.util;

import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

@Component
public class AssetConstants {

    public static final String ASSET_MODULE_NAME = "asset-registry";

    public static final String ASSET_COUNT_CODE = "AssetCountSchema";
    public static final String ASSET_TYPE_CODE = "AssetTypeSchema";
    public static final String BRAND_CODE = "BrandSchema";
    public static final String SYSTEM_CODE = "SystemSchema";
    public static final String WARRANTY_DURATION = "WarrantyDurationSchema";

    public static final String SYSTEM_DC = "DC";
    public static final String SYSTEM_AC_OFF_GRID = "AC_OFF_GRID";
    public static final Set<Double> VALID_DC_BATTERY_CAPACITIES = new HashSet<>(
            Arrays.asList(125.0, 150.0, 180.0, 200.0, 220.0));
    public static final Set<Double> VALID_DC_BATTERY_VOLTAGES = new HashSet<>(
            Arrays.asList(12.0, 48.0, 51.2, 12.8, 24.0));
    public static final Set<Double> VALID_AC_BATTERY_VOLTAGES = new HashSet<>(
            Arrays.asList(12.0, 12.8, 24.0));
    public static final Set<Double> VALID_CHARGE_CONTROLLER_VOLTAGES = new HashSet<>(
            Arrays.asList(12.0, 24.0));
    public static final Set<Double> VALID_TOTAL_CAPACITIES = new HashSet<>(
            Arrays.asList(1.8, 3.6, 4.8, 9.6, 14.4, 17.2, 24.0, 21.6, 19.2));
    public static final Set<Double> VALID_INVERTER_CAPACITIES = new HashSet<>(
            Arrays.asList(1.0, 3.0, 5.0, 6.0, 7.5, 10.0));
    public static final Set<Double> VALID_DC_PANEL_CAPACITIES = new HashSet<>(
            Arrays.asList(550.0, 555.0, 560.0, 565.0, 570.0, 575.0, 580.0, 585.0, 590.0, 595.0, 600.0, 125.0));
    public static final Set<String> VALID_BATTERY_TYPES = new HashSet<>(
            Arrays.asList("Lithium", "Lead Acid"));

    /**
     * assetDetails key flagging an asset whose Asset Brand + Asset Serial Number combination already
     * exists somewhere in the registry, whatever its asset type.
     */
    public static final String IS_POTENTIAL_DUPLICATE = "isPotentialDuplicate";

    /**
     * assetDetails key holding the list of health facility names the same brand + serial number was
     * already submitted from, oldest submission first. Only present alongside
     * isPotentialDuplicate = true.
     */
    public static final String DUPLICATE_FACILITY_NAME = "duplicateFacilityName";

    /**
     * additionalDetails key and value marking an asset ingested for a facility that was installed
     * outside the app. Such an asset has no activity facility, so activityFacilityID is neither
     * required nor validated for it.
     */
    public static final String ASSET_SOURCE = "source";
    public static final String LEGACY_INGESTION_SOURCE = "LEGACY_INGESTION";

}
