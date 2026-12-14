export const CORE_ROUTES = {
  employeeHome: "/employee",
  employeeLogin: "/employee/user/login",
  employeeForgotPassword: "/employee/user/forgot-password",
  employeeChangePassword: "/employee/user/change-password",
  // MH2-10: forced password change after login (same path as micro-ui core's ChangePassword `/required`).
  employeeForcedChangePassword: "/employee/user/change-password/required",
  employeeProfile: "/employee/profile",
  employeeHelp: "/employee/help",
} as const;
