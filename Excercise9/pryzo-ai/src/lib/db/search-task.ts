import { isValidObjectId } from "mongoose";

import { connectDB } from "@/lib/db/mongoose";

import SearchTaskModel from "@/models/SearchTask";

import type { SearchTaskRecord } from "@/types/search-task";

export async function updateSearchTask(
  taskId: string,
  updates: Partial<SearchTaskRecord>,
) {
  if (!isValidObjectId(taskId)) {
    throw new Error("Invalid search task ID.");
  }

  await connectDB();

  const task = await SearchTaskModel.findByIdAndUpdate(
    taskId,
    {
      $set: updates,
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!task) {
    throw new Error("Search task was not found.");
  }

  return task;
}
