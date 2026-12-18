package org.egov.im.util;

import org.apache.commons.lang.StringUtils;
import org.egov.im.web.models.Incident;

import static org.egov.im.util.IMConstants.HF_REINSTALL_SUBTYPE;
import static org.egov.im.util.IMConstants.HF_SUPPORT_TYPE;
import static org.egov.im.util.IMConstants.HF_UNINSTALL_SUBTYPE;
import static org.egov.im.util.IMConstants.TICKET_TYPE_REINSTALL;
import static org.egov.im.util.IMConstants.TICKET_TYPE_UNINSTALL;

/**
 * Uninstall and Reinstall requests change the facility's status. CRM raises them as the Uninstall /
 * Reinstall issue types; a facility user as a sub-type of Additional Support.
 */
public final class InstallationTickets {

    private InstallationTickets() {
    }

    public static boolean isUninstall(Incident incident) {
        return is(incident, TICKET_TYPE_UNINSTALL, HF_UNINSTALL_SUBTYPE);
    }

    public static boolean isReinstall(Incident incident) {
        return is(incident, TICKET_TYPE_REINSTALL, HF_REINSTALL_SUBTYPE);
    }

    /** A facility user's Additional Support ticket (any sub-type). */
    public static boolean isHfSupport(Incident incident) {
        return incident != null && HF_SUPPORT_TYPE.equalsIgnoreCase(StringUtils.trim(incident.getIncidentType()));
    }

    private static boolean is(Incident incident, String crmType, String hfSubType) {
        if (incident == null) {
            return false;
        }
        String type = StringUtils.trim(incident.getIncidentType());
        return crmType.equalsIgnoreCase(type)
                || (HF_SUPPORT_TYPE.equalsIgnoreCase(type) && hfSubType.equals(StringUtils.trim(incident.getIncidentSubType())));
    }
}
