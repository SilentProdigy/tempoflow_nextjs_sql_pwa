"use client";

import { uid } from "./utils";

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

const AUTH_IDB_NAME = "tempoflow_local_auth_v1";
const USERS_STORE = "users";
const SESSION_STORE = "session";
const ACTIVE_SESSION_KEY = "active_user_id";

function openAuthIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUTH_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(USERS_STORE)) {
        db.createObjectStore(USERS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SESSION_STORE)) {
        db.createObjectStore(SESSION_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function toSessionUser(user: LocalUser): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

async function listAllUsers(): Promise<LocalUser[]> {
  const db = await openAuthIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(USERS_STORE, "readonly");
    const req = tx.objectStore(USERS_STORE).getAll();
    req.onsuccess = () => resolve((req.result as LocalUser[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function saveUser(user: LocalUser): Promise<void> {
  const db = await openAuthIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(USERS_STORE, "readwrite");
    const req = tx.objectStore(USERS_STORE).put(user);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function setSessionUserId(userId: string | null): Promise<void> {
  const db = await openAuthIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readwrite");
    const store = tx.objectStore(SESSION_STORE);
    const req = userId ? store.put(userId, ACTIVE_SESSION_KEY) : store.delete(ACTIVE_SESSION_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getActiveSession(): Promise<SessionUser | null> {
  try {
    const db = await openAuthIdb();
    const userId: string | undefined = await new Promise((resolve, reject) => {
      const tx = db.transaction(SESSION_STORE, "readonly");
      const req = tx.objectStore(SESSION_STORE).get(ACTIVE_SESSION_KEY);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!userId) return null;
    const users = await listAllUsers();
    const found = users.find((u) => u.id === userId);
    return found ? toSessionUser(found) : null;
  } catch {
    return null;
  }
}

export async function hasAnyLocalAccount(): Promise<boolean> {
  try {
    const users = await listAllUsers();
    return users.length > 0;
  } catch {
    return false;
  }
}

export async function registerLocalAccount(
  name: string,
  email: string,
  password: string
): Promise<SessionUser> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName) throw new Error("Please enter your name.");
  if (!cleanEmail || cleanEmail.length < 3) throw new Error("Please enter a valid email or username.");
  if (password.length < 6) throw new Error("Password must be at least 6 characters.");

  const users = await listAllUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error("An account with this email/username already exists on this device.");
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const passwordHash = await hashPassword(password, salt);

  const user: LocalUser = {
    id: uid("usr"),
    name: cleanName,
    email: cleanEmail,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  await saveUser(user);
  await setSessionUserId(user.id);
  return toSessionUser(user);
}

export async function loginLocalAccount(
  email: string,
  password: string
): Promise<SessionUser> {
  const cleanEmail = email.trim().toLowerCase();
  const users = await listAllUsers();
  const found = users.find((u) => u.email === cleanEmail);

  if (!found) {
    throw new Error("No local account found with that email/username.");
  }

  const candidateHash = await hashPassword(password, found.salt);
  if (candidateHash !== found.passwordHash) {
    throw new Error("Incorrect password.");
  }

  await setSessionUserId(found.id);
  return toSessionUser(found);
}

export async function logoutLocalAccount(): Promise<void> {
  await setSessionUserId(null);
}
