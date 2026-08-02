export type AuthUser = {
  identityProvider: 'github';
  userId: string;
  userDetails: string;
  userRoles: string[];
};

export type AuthState = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
};

export type ApiError = {
  error: string;
  message: string;
  statusCode: number;
};
