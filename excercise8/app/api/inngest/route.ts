import { serve } from "inngest/next";
import { inngest } from "../../inngest/client";
import { reminder } from "@/app/inngest/functions/reminder";
import { approvalWorkflow } from "@/app/inngest/functions/approval-workflow";


import { orderWorkflow } from "@/app/inngest/functions/order-workflow";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    reminder,
    orderWorkflow,
    approvalWorkflow

  ],
});
