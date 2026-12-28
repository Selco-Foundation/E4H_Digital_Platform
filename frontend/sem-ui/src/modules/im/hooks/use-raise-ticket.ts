import {
  extractApiErrorMessage,
  fetchMdmsMasters,
  i18n,
  tenantId,
  translateOr,
  useAuthStore,
  useBoundary,
  useTranslate,
} from "@/shared";
import { toast } from "@/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  HF_SUPPORT_COMPONENT,
  MAX_COMMENT_LENGTH,
  REINSTALL_COMPONENT,
  UNINSTALLED_FACILITY_STATUS,
} from "../constants/create-ticket";
import { searchComplainantFacilities } from "../services/complainant-facility";
import { isFacilityUser } from "../utils/access";
import { searchInbox } from "../services/inbox";
import { submitIncident } from "../services/incident";
import type { ExistingTicket } from "../utils/raise-ticket";
import {
  buildDuplicateCheckFilters,
  buildRaiseTicketPayload,
  hfInstallationWorking,
  installationPreset,
  issueTypeOf,
  needsFirUpload,
  serviceDefsForReporter,
  toComponentOptions,
  toExistingTickets,
  toFacilityChoices,
  toFacilityComponentOptions,
  toFacilityObservationOptions,
  toLocationOptions,
  toObservationOptions,
  toWorkingOptions,
} from "../utils/raise-ticket";
import { useTicketUploads } from "./use-ticket-uploads";

export type RaiseTicketStep = 1 | 2 | 3 | 4;

/** The Figma's four-step wizard (facility users), or micro-ui's single form (CRM). */
export type RaiseTicketLayout = "wizard" | "form";

interface Picks {
  district?: string;
  block?: string;
  facility?: string;
  component?: string;
  observation?: string;
  working?: string;
}

/** The English name micro-ui sends for a district or block; the code when there is none. */
function englishBoundaryName(code: string | undefined): string {
  if (!code) return "";
  const key = `Boundary_${code}`;
  const name = i18n.t(key, { lng: "en_IN" });
  return name && name !== key ? name : code;
}

/**
 * Raise a Ticket's state and rules (micro-ui CreateComplaint). The wizard checks for an existing
 * ticket between steps 2 and 3; the single form checks on Submit and then submits.
 */
export function useRaiseTicket(layout: RaiseTicketLayout = "wizard") {
  const { t } = useTranslate();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const signedIn = Boolean(accessToken && employeeTenantId);

  const [step, setStep] = useState<RaiseTicketStep>(1);
  const [picks, setPicks] = useState<Picks>({});
  const [comments, setComments] = useState("");
  const [existingTickets, setExistingTickets] = useState<ExistingTicket[]>([]);
  const [isCheckingDuplicates, setCheckingDuplicates] = useState(false);
  const uploads = useTicketUploads();

  const masters = useQuery({
    queryKey: ["im-raise-ticket-masters"],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: () =>
      fetchMdmsMasters(tenantId(), "Incident", ["ServiceDefs", "SystemFunctionality", "Component"], accessToken!, user),
  });
  const facilitiesQuery = useQuery({
    queryKey: ["im-complainant-facilities", employeeTenantId],
    enabled: signedIn,
    staleTime: 5 * 60_000,
    queryFn: () => searchComplainantFacilities(employeeTenantId!, accessToken!, user),
  });
  const facilityCodes = (facilitiesQuery.data?.facilities ?? []).flatMap((facility) =>
    facility.boundaryCode ? [facility.boundaryCode] : [],
  );
  const boundaries = useBoundary(facilityCodes).data;
  const facilities = toFacilityChoices(facilitiesQuery.data, boundaries);

  // One facility: nothing to pick, as in micro-ui where the pickers lock to it.
  const only = facilities.length === 1 ? facilities[0] : undefined;
  const district = picks.district ?? only?.districtCode;
  const block = picks.block ?? only?.blockCode;
  const facility = picks.facility ?? only?.code;
  const location = toLocationOptions(facilities, district, block, t);

  // An uninstalled facility can only ask to be reinstalled: CRM through Reinstall, a facility user
  // through any Additional Support request. Uninstall/Reinstall fix the rest.
  const facilityUser = isFacilityUser(user?.roles);
  const uninstalled =
    facilities.find((choice) => choice.code === facility)?.status === UNINSTALLED_FACILITY_STATUS;
  const lockedComponent = facilityUser ? HF_SUPPORT_COMPONENT : REINSTALL_COMPONENT;
  const component = uninstalled ? lockedComponent : picks.component;
  const preset = facilityUser ? undefined : installationPreset(component);
  const observation = preset?.observation ?? picks.observation;
  const working = preset?.systemFunctional ?? hfInstallationWorking(observation) ?? picks.working;

  const serviceDefs = serviceDefsForReporter(masters.data?.ServiceDefs, facilityUser);
  // Facility users pick an Incident.Component and the ticket goes under their observation's menuPath;
  // CRM picks the menuPath itself.
  const issueType = facilityUser ? issueTypeOf(serviceDefs, observation) : component;
  const components = facilityUser
    ? toFacilityComponentOptions(masters.data?.Component, serviceDefs, t)
    : toComponentOptions(serviceDefs, t);
  let observations = facilityUser
    ? toFacilityObservationOptions(serviceDefs, component, t)
    : toObservationOptions(serviceDefs, component, t);
  if (preset && !observations.some((option) => option.value === preset.observation)) {
    observations = [
      ...observations,
      {
        value: preset.observation,
        label: translateOr(t, `SERVICEDEFS.${preset.observation.toUpperCase()}`, preset.observation),
      },
    ];
  }
  const workingOptions = toWorkingOptions(masters.data?.SystemFunctionality, t);
  const firRequired = needsFirUpload(component);

  const canContinue: Record<RaiseTicketStep, boolean> = {
    1: Boolean(facility && district && block && component && working),
    2: Boolean(observation && issueType),
    3: !uploads.isUploading && comments.length <= MAX_COMMENT_LENGTH && (!firRequired || uploads.hasFir),
    4: true,
  };

  const submit = useMutation({
    mutationFn: () =>
      submitIncident(
        buildRaiseTicketPayload({
          tenantId: employeeTenantId!,
          user: user!,
          districtName: englishBoundaryName(district),
          blockName: englishBoundaryName(block),
          facility: facility!,
          component: issueType!,
          observation: observation!,
          working: working!,
          comments,
          documents: uploads.documents,
        }),
        employeeTenantId!,
        accessToken!,
        user,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["im-inbox"] }),
    onError: (error) => {
      toast.error(translateOr(t, "IM_TICKET_CREATE_FAILED", "The ticket could not be raised"), {
        description:
          extractApiErrorMessage(error) ??
          translateOr(t, "CS_COMMON_SOMETHING_WENT_WRONG", "Something went wrong. Please try again."),
      });
    },
  });

  /** Past what the check guards: the wizard's step 3, or the form's submission. */
  const proceedPastDuplicateCheck = () => {
    if (layout === "form") {
      submit.mutate();
    } else {
      setStep(3);
    }
  };

  /** Looks for an open ticket that makes this one a duplicate before going on. */
  const checkDuplicatesThenContinue = async () => {
    const filters = buildDuplicateCheckFilters(facility!, issueType!, observation!, facilityUser, component);
    if (!filters) {
      proceedPastDuplicateCheck();
      return;
    }
    setCheckingDuplicates(true);
    try {
      const response = await searchInbox(employeeTenantId!, undefined, filters, accessToken!, user);
      const found = toExistingTickets(response, employeeTenantId!);
      if (found.length) {
        setExistingTickets(found);
        return;
      }
    } catch {
      // As in micro-ui, a failed check doesn't stop the ticket; the backend still rejects a duplicate.
    } finally {
      setCheckingDuplicates(false);
    }
    proceedPastDuplicateCheck();
  };

  // The form is one page, so it needs every step's answers at once.
  const formComplete = canContinue[1] && canContinue[2] && canContinue[3];

  const next = () => {
    if (layout === "form") {
      if (formComplete) void checkDuplicatesThenContinue();
      return;
    }
    if (!canContinue[step]) return;
    if (step === 2) {
      void checkDuplicatesThenContinue();
      return;
    }
    if (step === 4) {
      submit.mutate();
      return;
    }
    setStep((step + 1) as RaiseTicketStep);
  };

  return {
    step,
    next,
    back: () => setStep((Math.max(1, step - 1)) as RaiseTicketStep),
    canContinue: layout === "form" ? formComplete : canContinue[step],
    isLoading: masters.isLoading || facilitiesQuery.isLoading,
    isCheckingDuplicates,
    existingTickets,
    /** "Yes, continue" on the existing-ticket notice; none for a facility user, whom the backend refuses. */
    continueDespiteExisting: facilityUser
      ? undefined
      : () => {
          setExistingTickets([]);
          proceedPastDuplicateCheck();
        },
    values: { district, block, facility, component, observation, working, comments },
    options: { ...location, components, observations, workingOptions },
    /** Several facilities to choose between: the location pickers are shown. */
    showLocation: facilities.length > 1,
    componentLocked: uninstalled,
    answersLocked: Boolean(preset),
    firRequired,
    set: {
      district: (value: string) => setPicks((current) => ({ ...current, district: value, block: undefined, facility: undefined })),
      block: (value: string) => setPicks((current) => ({ ...current, block: value, facility: undefined })),
      facility: (value: string) => setPicks((current) => ({ ...current, facility: value })),
      // A new component starts its answers over, as in micro-ui.
      component: (value: string) =>
        setPicks((current) => ({ ...current, component: value, observation: undefined, working: undefined })),
      observation: (value: string) => setPicks((current) => ({ ...current, observation: value })),
      working: (value: string) => setPicks((current) => ({ ...current, working: value })),
      comments: setComments,
    },
    uploads,
    submit,
    submittedTicketId: submit.data?.IncidentWrappers?.[0]?.incident?.incidentId,
  };
}
