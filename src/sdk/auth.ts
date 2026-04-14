import type {
  BootstrapSetupInput,
  BootstrapSetupOutput,
  CurrentUserOutput,
  DevSignInInput,
  DevSignInOutput,
  RevokeSessionInput,
  RevokeSessionOutput,
} from "../contracts.ts";
import type { JsonTransport } from "./client.ts";

export function createAuthApi(transport: JsonTransport) {
  return {
    async bootstrap(input: BootstrapSetupInput): Promise<BootstrapSetupOutput> {
      const result = await transport.request<BootstrapSetupOutput>("authBootstrap", {
        body: input,
      });
      transport.setSessionToken(result.sessionToken);
      return result;
    },
    async currentUser(): Promise<CurrentUserOutput> {
      return transport.request<CurrentUserOutput>("authCurrentUser");
    },
    async devSignIn(input: DevSignInInput): Promise<DevSignInOutput> {
      const result = await transport.request<DevSignInOutput>("authDevSignIn", {
        body: input,
      });
      transport.setSessionToken(result.sessionToken);
      return result;
    },
    async revokeSession(input: RevokeSessionInput): Promise<RevokeSessionOutput> {
      return transport.request<RevokeSessionOutput>("authSessionsRevoke", {
        body: input,
      });
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;