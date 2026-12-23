import { createContext, useContext } from "react";
import { ClerkProvider, useClerk, useUser } from "@clerk/react";

const Account = createContext({ ready: true, user: null, clerk: null });
export const useAccount = () => useContext(Account);

function Session({ children }) {
  const clerk = useClerk();
  const { isLoaded, user } = useUser();
  return <Account.Provider value={{ ready: isLoaded, user, clerk }}>{children}</Account.Provider>;
}

export default function AccountProvider({ children }) {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!key) return children;
  return (
    <ClerkProvider publishableKey={key}>
      <Session>{children}</Session>
    </ClerkProvider>
  );
}
