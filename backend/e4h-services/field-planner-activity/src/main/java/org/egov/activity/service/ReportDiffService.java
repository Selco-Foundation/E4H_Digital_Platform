package org.egov.activity.service;

import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportData;
import org.egov.activity.web.models.reportversion.ReportDocument;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.AssetChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.ChangeType;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.DocumentChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.FieldChange;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

/** Compares the content of two report versions, section by section. */
@Service
public class ReportDiffService {

    static final String ASSET_ID_KEY = "assetId";
    static final String ASSET_TYPE_KEY = "assetTypeID";

    /**
     * They change on every _update without the supervisor correcting anything. Compared lower case and
     * without underscores, so created_by and createdBy both match.
     */
    private static final Set<String> AUDIT_FIELDS = Set.of("auditdetails", "createdby", "createdtime",
            "lastmodifiedby", "lastmodifiedtime", "lastmodified");

    public ReportVersionDiff diff(ActivityFacilityReportVersion from, ActivityFacilityReportVersion to) {
        ReportData before = from.getReportData() != null ? from.getReportData() : new ReportData();
        ReportData after = to.getReportData() != null ? to.getReportData() : new ReportData();
        return ReportVersionDiff.builder()
                .fromVersion(from.getVersion())
                .toVersion(to.getVersion())
                .bom(diffFields(before.getBom(), after.getBom()))
                .additionalDetails(diffFields(before.getAdditionalDetails(), after.getAdditionalDetails()))
                .assets(diffAssets(before.getAssets(), after.getAssets()))
                .documents(diffDocuments(from.getDocuments(), to.getDocuments()))
                .build();
    }

    private List<FieldChange> diffFields(Map<String, Object> before, Map<String, Object> after) {
        Map<String, Object> beforeByPath = flatten(before);
        Map<String, Object> afterByPath = flatten(after);
        Set<String> paths = new LinkedHashSet<>(beforeByPath.keySet());
        paths.addAll(afterByPath.keySet());

        List<FieldChange> changes = new ArrayList<>();
        for (String path : paths) {
            Object beforeValue = beforeByPath.get(path);
            Object afterValue = afterByPath.get(path);
            if (!Objects.equals(comparable(beforeValue), comparable(afterValue))) {
                changes.add(new FieldChange(path, beforeValue, afterValue));
            }
        }
        return changes;
    }

    private List<AssetChange> diffAssets(List<Map<String, Object>> before, List<Map<String, Object>> after) {
        Map<String, Map<String, Object>> beforeById = byAssetId(before);
        Map<String, Map<String, Object>> afterById = byAssetId(after);
        Set<String> assetIds = new LinkedHashSet<>(beforeById.keySet());
        assetIds.addAll(afterById.keySet());

        List<AssetChange> changes = new ArrayList<>();
        for (String assetId : assetIds) {
            Map<String, Object> beforeAsset = beforeById.get(assetId);
            Map<String, Object> afterAsset = afterById.get(assetId);
            List<FieldChange> fields = diffFields(withoutId(beforeAsset), withoutId(afterAsset));
            ChangeType change = beforeAsset == null ? ChangeType.ADDED
                    : afterAsset == null ? ChangeType.REMOVED : ChangeType.MODIFIED;
            if (change == ChangeType.MODIFIED && fields.isEmpty()) {
                continue;
            }
            Object assetType = (afterAsset != null ? afterAsset : beforeAsset).get(ASSET_TYPE_KEY);
            changes.add(new AssetChange(assetId, assetType == null ? null : String.valueOf(assetType), change, fields));
        }
        return changes;
    }

    private List<DocumentChange> diffDocuments(List<ReportDocument> before, List<ReportDocument> after) {
        Map<String, Set<String>> beforeByType = fileStoreIdsByType(before);
        Map<String, Set<String>> afterByType = fileStoreIdsByType(after);
        Set<String> types = new TreeSet<>(beforeByType.keySet());
        types.addAll(afterByType.keySet());

        List<DocumentChange> changes = new ArrayList<>();
        for (String type : types) {
            Set<String> beforeIds = beforeByType.getOrDefault(type, Set.of());
            Set<String> afterIds = afterByType.getOrDefault(type, Set.of());
            List<String> added = afterIds.stream().filter(id -> !beforeIds.contains(id)).toList();
            List<String> removed = beforeIds.stream().filter(id -> !afterIds.contains(id)).toList();
            if (!added.isEmpty() || !removed.isEmpty()) {
                changes.add(new DocumentChange(type, added, removed));
            }
        }
        return changes;
    }

    private static Map<String, Map<String, Object>> byAssetId(List<Map<String, Object>> assets) {
        Map<String, Map<String, Object>> byId = new LinkedHashMap<>();
        if (assets != null) {
            assets.forEach(asset -> byId.put(String.valueOf(asset.get(ASSET_ID_KEY)), asset));
        }
        return byId;
    }

    private static Map<String, Object> withoutId(Map<String, Object> asset) {
        if (asset == null) {
            return Map.of();
        }
        Map<String, Object> copy = new LinkedHashMap<>(asset);
        copy.remove(ASSET_ID_KEY);
        return copy;
    }

    private static Map<String, Set<String>> fileStoreIdsByType(List<ReportDocument> documents) {
        Map<String, Set<String>> byType = new TreeMap<>();
        if (documents != null) {
            documents.forEach(document -> byType
                    .computeIfAbsent(document.documentType(), type -> new LinkedHashSet<>())
                    .add(document.fileStoreId()));
        }
        return byType;
    }

    /** {@code {"panel": {"rows": [{"count": 10}]}}} becomes {@code panel.rows[0].count -> 10}. */
    private static Map<String, Object> flatten(Map<String, Object> json) {
        Map<String, Object> flat = new LinkedHashMap<>();
        if (json != null) {
            flatten("", json, flat);
        }
        return flat;
    }

    private static void flatten(String path, Object value, Map<String, Object> flat) {
        if (value instanceof Map<?, ?> map) {
            map.forEach((key, child) -> {
                String name = String.valueOf(key);
                if (!AUDIT_FIELDS.contains(name.replace("_", "").toLowerCase(Locale.ROOT))) {
                    flatten(path.isEmpty() ? name : path + "." + name, child, flat);
                }
            });
        } else if (value instanceof List<?> list) {
            for (int i = 0; i < list.size(); i++) {
                flatten(path + "[" + i + "]", list.get(i), flat);
            }
        } else {
            flat.put(path, value);
        }
    }

    /** Ignores leading/trailing spaces, and the 10 / 10.0 difference a JSON round trip can introduce. */
    private static Object comparable(Object value) {
        if (value instanceof String text) {
            return text.trim();
        }
        if (value instanceof Number number) {
            return new BigDecimal(number.toString()).stripTrailingZeros();
        }
        return value;
    }
}
