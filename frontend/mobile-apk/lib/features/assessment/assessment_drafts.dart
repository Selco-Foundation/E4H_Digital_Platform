import '../../data/nosql/cache_assessment_draft.dart';
import '../../model/assessment/assessment_form.dart';
import '../../model/assessment/assessment_form_type.dart';
import '../../model/assessment/assessment_queue.dart';
import '../../repositories/assessment_draft_repo.dart';
import '../../repositories/assessment_form_repo.dart';
import '../../utils/error_localization.dart';

/// Drafts the user may see: their own, in the phases their roles allow.
Future<List<CacheAssessmentDraft>> loadAssessmentDrafts(
  AssessmentDraftRepository drafts, {
  required String assessorId,
  required Set<AssessmentPhase> phases,
}) async {
  final names = {for (final p in phases) p.name};
  return [
    for (final d in await drafts.listDrafts(assessorId))
      if (names.contains(d.phase)) d,
  ];
}

/// Old Drafts "Sync": sends every pending draft as saved. A sent draft is
/// deleted; a refused one is marked blocked (conflict, no permission) or
/// keeps its failure reason. Returns how many failed.
Future<int> sendAssessmentDrafts(
  AssessmentDraftRepository drafts,
  AssessmentFormRepository forms,
  List<CacheAssessmentDraft> list,
) async {
  var failed = 0;
  for (final d in list.where((d) => d.status == AssessmentDraftStatus.pending)) {
    try {
      final request = drafts.requestOf(d);
      await forms.submitAssessment(request, formType: drafts.formTypeOf(d));
      await drafts.delete(request.tenantId, request.planFacilityId, request.assessmentPhase);
    } on AssessmentApiException catch (e) {
      failed++;
      if (e.isConflict || e.isAuthorizationFailure) {
        await drafts.markBlocked(d, e.message);
      } else {
        await drafts.markPendingFailure(d, e.message);
      }
    } catch (e) {
      failed++;
      await drafts.markPendingFailure(d, errorMessageKey(e));
    }
  }
  return failed;
}

/// The facility a draft was saved for, as the old Drafts page rebuilt it.
AssessmentQueueFacility assessmentDraftFacility(CacheAssessmentDraft d, AssessmentSubmissionRequest request) =>
    AssessmentQueueFacility(
      planFacilityId: request.planFacilityId,
      facilityName: d.facilityName,
      facilityCategory: request.facilityCategory,
      facilityType: d.facilityType,
      state: d.state,
      district: d.district,
      block: d.block,
    );
