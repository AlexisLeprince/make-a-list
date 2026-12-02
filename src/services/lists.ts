import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
  Timestamp,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type {
  ListDocument,
  NewList,
  SavedList,
  TaskType,
} from "../types/list";

export type ListChanges = Partial<Pick<ListDocument, "name" | "tasks">>;

function getListsCollection(uid: string) {
  if (!uid.trim()) {
    throw new Error("Un UID utilisateur est requis pour accéder aux listes.");
  }

  return collection(db, "users", uid, "lists");
}

function isTask(value: unknown): value is TaskType {
  return (
    typeof value === "object" &&
    value !== null &&
    "content" in value &&
    typeof value.content === "string" &&
    "done" in value &&
    typeof value.done === "boolean"
  );
}

function parseListDocument(data: DocumentData): ListDocument {
  if (
    typeof data.name !== "string" ||
    (data.type !== "to-do" && data.type !== "type2") ||
    !Array.isArray(data.tasks) ||
    !data.tasks.every(isTask) ||
    !(data.createdAt instanceof Timestamp) ||
    !(data.updatedAt instanceof Timestamp)
  ) {
    throw new Error("Une liste Firestore ne respecte pas le format attendu.");
  }

  return {
    name: data.name,
    type: data.type,
    tasks: data.tasks,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

function validateNewList(list: NewList): void {
  if (!list.name.trim()) {
    throw new Error("Le nom de la liste ne peut pas être vide.");
  }
  if (!list.type.trim()) {
    throw new Error("Le type de la liste ne peut pas être vide.");
  }
  if (!Array.isArray(list.tasks) || !list.tasks.every(isTask)) {
    throw new Error("Les tâches ne respectent pas le format attendu.");
  }
}

function getListReference(uid: string, listId: string) {
  if (!listId.trim()) {
    throw new Error("Un identifiant de liste est requis.");
  }

  return doc(getListsCollection(uid), listId);
}

export async function createList(
  uid: string,
  list: NewList,
): Promise<string> {
  validateNewList(list);

  const listReference = await addDoc(getListsCollection(uid), {
    ...list,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return listReference.id;
}

export async function getLists(uid: string): Promise<SavedList[]> {
  const snapshot = await getDocs(getListsCollection(uid));

  return snapshot.docs.map((listSnapshot) => ({
    id: listSnapshot.id,
    ...parseListDocument(listSnapshot.data()),
  }));
}

export async function updateList(
  uid: string,
  listId: string,
  changes: ListChanges,
): Promise<void> {
  if (Object.keys(changes).length === 0) {
    throw new Error("Indique au moins un champ à modifier.");
  }
  if (changes.name !== undefined && !changes.name.trim()) {
    throw new Error("Le nom de la liste ne peut pas être vide.");
  }
  if (changes.tasks !== undefined && !changes.tasks.every(isTask)) {
    throw new Error("Les tâches ne respectent pas le format attendu.");
  }

  await updateDoc(getListReference(uid, listId), {
    ...changes,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteList(
  uid: string,
  listId: string,
): Promise<void> {
  await deleteDoc(getListReference(uid, listId));
}
