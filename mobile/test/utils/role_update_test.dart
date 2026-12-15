import 'package:flutter_test/flutter_test.dart';

import '../../lib/blocs/user_type/user_type.dart';
import '../../lib/utils/role_login_resolver.dart';
import '../../lib/utils/role_update.dart';

void main() {
  const partA = installationReportPartAEditorRoleCode;
  const partB = installationReportPartBEditorRoleCode;
  const amc = amcFieldStaffRoleCode;

  RoleUpdateAction decide(
    Set<String> previous,
    Set<String> next,
    RoleSelectionOption? module,
  ) => decideRoleUpdateAction(
    previous: previous,
    next: next,
    currentModule: module,
  );

  test('same roles need no action, whatever their order', () {
    expect(
      decide({amc, partA}, {partA, amc}, RoleSelectionOption.amc),
      RoleUpdateAction.none,
    );
  });

  test('an added role only notifies; the user stays put', () {
    expect(
      decide({amc}, {amc, partA}, RoleSelectionOption.amc),
      RoleUpdateAction.notify,
    );
  });

  test('losing an unrelated role keeps the current module', () {
    expect(
      decide({amc, partA}, {amc}, RoleSelectionOption.amc),
      RoleUpdateAction.notify,
    );
  });

  test("losing the current module's role leaves the module", () {
    expect(
      decide({amc, partA}, {partA}, RoleSelectionOption.amc),
      RoleUpdateAction.leaveModule,
    );
  });

  test('a staff user who also gains Part B may finish the staff screen', () {
    expect(
      decide({partA}, {partA, partB}, RoleSelectionOption.staff),
      RoleUpdateAction.notify,
    );
  });

  test('a supervisor who loses Part B leaves the supervisor module', () {
    expect(
      decide({partA, partB}, {partA}, RoleSelectionOption.supervisor),
      RoleUpdateAction.leaveModule,
    );
  });

  test('no module chosen yet (role selection) only notifies', () {
    expect(decide({amc, partA}, {amc}, null), RoleUpdateAction.notify);
  });

  test('losing every app role logs out', () {
    expect(
      decide({amc}, {'EMPLOYEE'}, RoleSelectionOption.amc),
      RoleUpdateAction.logout,
    );
  });

  test('assessment stays allowed while either assessment role remains', () {
    expect(
      decide(
        {assessorRoleCode, fieldPocRoleCode},
        {fieldPocRoleCode},
        RoleSelectionOption.assessment,
      ),
      RoleUpdateAction.notify,
    );
  });

  test('user type state maps to its module', () {
    expect(
      moduleForUserType(const UserTypeState.staff()),
      RoleSelectionOption.staff,
    );
    expect(
      moduleForUserType(const UserTypeState.supervisor()),
      RoleSelectionOption.supervisor,
    );
    expect(
      moduleForUserType(const UserTypeState.amc()),
      RoleSelectionOption.amc,
    );
    expect(
      moduleForUserType(const UserTypeState.assessor()),
      RoleSelectionOption.assessment,
    );
    expect(moduleForUserType(const UserTypeState.initial()), isNull);
  });

  test('availableModules keeps role-selection order and Part B precedence', () {
    expect(
      RoleLoginResolver.availableModules([assessorRoleCode, amc, partA, partB]),
      [
        RoleSelectionOption.supervisor,
        RoleSelectionOption.amc,
        RoleSelectionOption.assessment,
      ],
    );
    expect(RoleLoginResolver.availableModules(['EMPLOYEE', null]), isEmpty);
  });
}
