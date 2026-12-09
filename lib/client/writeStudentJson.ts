import {appPath} from "@/lib/app-path";
import {getStoredAuth, refreshStoredAuth, type UrologicsUser} from "@/lib/urologics-auth";
export async function writeStudentJson<T>(path:string, body:unknown, user:UrologicsUser):Promise<T> {
  const stored = getStoredAuth();
  if (!stored || stored.uid !== user.uid) throw new Error("Sign in to continue.");
  const current = stored.expiresAt <= Date.now() + 60000 ? await refreshStoredAuth(stored) : stored;
  const response = await fetch(appPath(path),{method:"POST",cache:"no-store",
    headers:{Authorization:"Bearer "+current.idToken,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save. Please try again.");
  return data;
}
