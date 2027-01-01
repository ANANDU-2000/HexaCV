/** An admin lands in Admin. Opening their own account lasts for this tab. */
const KEY = "hexa-own-account";

export const showOwnAccount = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(KEY, "1");
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage the menu still goes where they asked.
  }
};

/** Home is Admin for an admin, until they ask for their own account. */
export const opensAdmin = (role?: string | null) => {
  if (role !== "admin") return false;
  try {
    return sessionStorage.getItem(KEY) !== "1";
  } catch {
    return false;
  }
};
