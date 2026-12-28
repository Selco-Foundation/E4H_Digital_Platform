-- Priorities of the new CRM and facility user issue types (docs/incident-management/issue-types/issue_types.json).
-- A ticket's priority is looked up here by type and sub-type, not in MDMS; an unknown pair is MEDIUM.
-- The lookup takes the highest matching row, so every existing row of a pair is updated, whatever the case
-- of its type. The NON_FUNCTIONAL row and the old issue types are left alone. Can be run again.

CREATE TEMP TABLE new_issue_type_priority (
    incidenttype VARCHAR(255) NOT NULL,
    incidentsubtype VARCHAR(255) NOT NULL,
    priority VARCHAR(50) NOT NULL
) ON COMMIT DROP;

INSERT INTO new_issue_type_priority (incidenttype, incidentsubtype, priority) VALUES
    ('ARRAY JUNCTION BOX', 'burned', 'HIGH'),
    ('ARRAY JUNCTION BOX', 'other', 'LOW'),
    ('ARRAY JUNCTION BOX', 'mcbfailure', 'HIGH'),
    ('ARRAY JUNCTION BOX', 'SpdBurnt', 'MEDIUM'),
    ('BATTERY', 'Acidleakage', 'MEDIUM'),
    ('BATTERY', 'CableDisconnected', 'HIGH'),
    ('BATTERY', 'BurnedBattery', 'HIGH'),
    ('BATTERY', 'DeepDischarge', 'HIGH'),
    ('BATTERY', 'other', 'LOW'),
    ('BATTERY', 'highvoltage', 'MEDIUM'),
    ('BATTERY', 'Lowbackup', 'HIGH'),
    ('BATTERY', 'LowBatteryWater', 'MEDIUM'),
    ('BATTERY', 'LowPetroleumBattery', 'LOW'),
    ('BATTERY', 'Overcharge', 'MEDIUM'),
    ('CABLES', 'CableCutDamage', 'MEDIUM'),
    ('CABLES', 'LoadWiringIssue', 'MEDIUM'),
    ('CABLES', 'CableLooseDisconnected', 'MEDIUM'),
    ('Change Over Switch', 'Broken', 'MEDIUM'),
    ('Change Over Switch', 'Other', 'LOW'),
    ('Change Over Switch', 'NotWorking', 'MEDIUM'),
    ('CHARGE CONTROLLER', 'BurntorDamaged', 'HIGH'),
    ('CHARGE CONTROLLER', 'Continuousbuzzer', 'MEDIUM'),
    ('CHARGE CONTROLLER', 'DisconnectedbyHealthCentre', 'HIGH'),
    ('CHARGE CONTROLLER', 'Displaybroken', 'LOW'),
    ('CHARGE CONTROLLER', 'Errorcodeondisplay', 'MEDIUM'),
    ('CHARGE CONTROLLER', 'ErrorLightIndicatorsRedOrange', 'MEDIUM'),
    ('CHARGE CONTROLLER', 'InputOutputCableDamage', 'LOW'),
    ('CHARGE CONTROLLER', 'InputOutputCabledisconnectedorloosecables', 'LOW'),
    ('EARTHING CONNECTION', 'burned', 'MEDIUM'),
    ('EARTHING CONNECTION', 'CableDisconnected', 'LOW'),
    ('Earthing Pit', 'burned', 'MEDIUM'),
    ('Earthing Pit', 'other', 'LOW'),
    ('GIPB', 'Burnt', 'MEDIUM'),
    ('GIPB', 'mcbfailure', 'HIGH'),
    ('GIPB', 'others', 'LOW'),
    ('GIPB', 'Tripping', 'MEDIUM'),
    ('GRID', 'HighVoltage', 'MEDIUM'),
    ('GRID', 'ReverseVoltage', 'MEDIUM'),
    ('I Cannot Identify The Issue', 'CannotIdentifyIssue', 'MEDIUM'),
    ('INVERTER', 'BuzzerInverter', 'MEDIUM'),
    ('INVERTER', 'DisconnectedCable', 'HIGH'),
    ('INVERTER', 'DisconnectedHealthCentre', 'HIGH'),
    ('INVERTER', 'Other', 'LOW'),
    ('INVERTER', 'ErrorCodeDisplay', 'MEDIUM'),
    ('INVERTER', 'VoltageInverter', 'MEDIUM'),
    ('INVERTER', 'ShutdownInverter', 'HIGH'),
    ('INVERTER', 'TrippedInverter', 'HIGH'),
    ('LIGHTNING ARRESTOR', 'burned', 'MEDIUM'),
    ('LIGHTNING ARRESTOR', 'DisconnectedCable', 'MEDIUM'),
    ('LIGHTNING ARRESTOR', 'others', 'LOW'),
    ('PANEL', 'CrackPanel', 'HIGH'),
    ('PANEL', 'LoosePanel', 'MEDIUM'),
    ('PANEL', 'DisplacedPanelHealthCentre', 'HIGH'),
    ('PANEL', 'OtherPanel', 'LOW'),
    ('PANEL', 'DustOnPanels', 'MEDIUM'),
    ('PANEL', 'HotspotOnPanels', 'MEDIUM'),
    ('PANEL', 'LowGeneration', 'HIGH'),
    ('PANEL', 'RunningOnGrid', 'HIGH'),
    ('Reinstall', 'ReinstallSolarSystem', 'HIGH'),
    ('RMS Device', 'CableDisconnectedLoose', 'MEDIUM'),
    ('RMS Device', 'DisplayIssue', 'MEDIUM'),
    ('RMS Device', 'PhysicalDamage', 'MEDIUM'),
    ('Shifting', 'AjbShifting', 'MEDIUM'),
    ('Shifting', 'BatteryShifting', 'MEDIUM'),
    ('Shifting', 'ChangeOverSwitchShifting', 'MEDIUM'),
    ('Shifting', 'ChargeController', 'MEDIUM'),
    ('Shifting', 'EarthingConnectionsShifting', 'MEDIUM'),
    ('Shifting', 'EarthingPitShifting', 'MEDIUM'),
    ('Shifting', 'GipbShifting', 'MEDIUM'),
    ('Shifting', 'InverterShifting', 'MEDIUM'),
    ('Shifting', 'LightingArrestorShifting', 'MEDIUM'),
    ('Shifting', 'LoadWiringShifting', 'MEDIUM'),
    ('Shifting', 'OtherShifting', 'MEDIUM'),
    ('Shifting', 'PanelShifting', 'MEDIUM'),
    ('Shifting', 'SolarSystemShifting', 'MEDIUM'),
    ('Theft', 'TheftBattery', 'HIGH'),
    ('Theft', 'TheftOther', 'HIGH'),
    ('Theft', 'TheftInverter', 'HIGH'),
    ('Theft', 'TheftPanel', 'HIGH'),
    ('Uninstall', 'UninstallSolarSystem', 'MEDIUM'),
    ('INVERTER', 'INVERTER_NOT_WORKING', 'HIGH'),
    ('INVERTER', 'INVERTER_DISPLAY_ISSUE', 'HIGH'),
    ('INVERTER', 'INVERTER_BEEPING_SOUND', 'MEDIUM'),
    ('INVERTER', 'INVERTER_OTHER_ISSUE', 'MEDIUM'),
    ('CHARGE CONTROLLER', 'CHARGE_CONTROLLER_NOT_WORKING', 'HIGH'),
    ('CHARGE CONTROLLER', 'CHARGE_CONTROLLER_DISPLAY_ISSUE', 'HIGH'),
    ('CHARGE CONTROLLER', 'CHARGE_CONTROLLER_BEEPING_SOUND', 'HIGH'),
    ('CHARGE CONTROLLER', 'CHARGE_CONTROLLER_OTHER_ISSUE', 'MEDIUM'),
    ('BATTERY', 'BATTERY_NOT_HOLDING_CHARGE', 'HIGH'),
    ('BATTERY', 'BATTERY_WATER_LEVEL_ISSUE', 'HIGH'),
    ('BATTERY', 'BATTERY_LEAKAGE_PHYSICAL_DAMAGE', 'HIGH'),
    ('BATTERY', 'BATTERY_OTHER_ISSUE', 'MEDIUM'),
    ('PANEL', 'SOLAR_PANEL_BROKEN', 'HIGH'),
    ('PANEL', 'SOLAR_PANEL_LOOSE', 'MEDIUM'),
    ('PANEL', 'SOLAR_PANEL_NOT_GENERATING_POWER', 'HIGH'),
    ('PANEL', 'SOLAR_PANEL_OTHER_ISSUE', 'MEDIUM'),
    ('RMS Device', 'RMS_DEVICE_DAMAGED', 'MEDIUM'),
    ('RMS Device', 'RMS_DEVICE_DISPLAY_ISSUE', 'MEDIUM'),
    ('CABLES', 'CABLE_DAMAGED', 'MEDIUM'),
    ('CABLES', 'CABLE_LOOSE_DISCONNECTED', 'MEDIUM'),
    ('CABLES', 'CABLE_OTHER_ISSUE', 'MEDIUM'),
    ('Theft', 'THEFT_ENTIRE_SOLAR_SYSTEM', 'HIGH'),
    ('Theft', 'THEFT_INVERTER', 'HIGH'),
    ('Theft', 'THEFT_BATTERY', 'HIGH'),
    ('Theft', 'THEFT_SOLAR_PANEL', 'HIGH'),
    ('Theft', 'THEFT_CABLE', 'HIGH'),
    ('Theft', 'THEFT_OTHER', 'HIGH'),
    ('ADDITIONAL SUPPORT', 'ADDITIONAL_SUPPORT_SHIFTING_REQUIRED', 'MEDIUM'),
    ('ADDITIONAL SUPPORT', 'ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED', 'MEDIUM'),
    ('ADDITIONAL SUPPORT', 'ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED', 'HIGH'),
    ('ADDITIONAL SUPPORT', 'ADDITIONAL_SUPPORT_CALL_BACK_FROM_CRM', 'HIGH');

UPDATE im_services_priority p
SET priority = n.priority
FROM new_issue_type_priority n
WHERE p.tenantid = 'in'
  AND UPPER(p.incidenttype) = UPPER(n.incidenttype)
  AND p.incidentsubtype = n.incidentsubtype
  AND p.systemfunctional IS NULL
  AND p.priority IS DISTINCT FROM n.priority;

INSERT INTO im_services_priority (tenantid, incidenttype, incidentsubtype, systemfunctional, priority)
SELECT 'in', n.incidenttype, n.incidentsubtype, NULL, n.priority
FROM new_issue_type_priority n
WHERE NOT EXISTS (
    SELECT 1
    FROM im_services_priority p
    WHERE p.tenantid = 'in'
      AND p.incidenttype = n.incidenttype
      AND p.incidentsubtype = n.incidentsubtype
      AND p.systemfunctional IS NULL
);
