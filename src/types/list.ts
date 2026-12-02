import type { Timestamp } from "firebase/firestore";

export type ListType = "to-do" | "type2";

export type TaskType = {
    content: string;
    done: boolean;
};

export type ListDocument = {
    name: string;
    type: ListType;
    tasks: TaskType[];
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export type SavedList = ListDocument & {
  id: string;
};

export type NewList = Pick<ListDocument, "name" | "type" | "tasks">;