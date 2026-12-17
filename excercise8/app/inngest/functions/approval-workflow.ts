import { NonRetriableError } from "inngest";
import { inngest } from "../client";

export const approvalWorkflow = inngest.createFunction(
  {
    id: "approval-workflow",
    triggers: { event: "workflow/start" },
    retries: 2,
  },
  async ({ event, step }) => {
    const { requestId, action } = event.data;

    // Step 1: Xaqiiji xogta codsiga (Validation + NonRetriableError)
    const processed = await step.run("process-request", async () => {
      if (!requestId || !action || action.trim() === "") {
        throw new NonRetriableError(
          "Codsigu ma dhammaystirna: Request ID iyo Action waa khasab."
        );
      }

      console.log(`📋 Codsiga cusub ee la diiwaangeliyay: [${requestId}] - ${action}`);
      return {
        requestId,
        action,
        status: "pending_approval",
        requestedAt: new Date().toISOString(),
      };
    });

    // Step 2: Sug go'aanka maamulka (ilaa 1 daqiiqo)
    const approval = await step.waitForEvent("wait-for-approval", {
      event: "workflow/approval",
      timeout: "1m",
      match: "data.requestId",
    });

    // Haddii waqtigu dhammaado (1m) iyadoo aan la jawaabin
    if (!approval) {
      await step.run("handle-timeout", async () => {
        console.log(`⏰ Waqtigii wuu dhammaaday codsiga: ${requestId}`);
      });

      return {
        requestId,
        action: processed.action,
        status: "timeout",
        message: "Maamuluhu kama jawaabin codsiga 1 daqiiqo gudaheed.",
      };
    }

    // Step 3: Fuli go'aanka maamulaha (Approve ama Reject)
    const result = await step.run("execute-action", async () => {
      if (approval.data.approved) {
        console.log(`✅ Waa la aqbalay: ${action} (ID: ${requestId})`);
        return {
          requestId,
          status: "completed",
          action,
          approvedAt: new Date().toISOString(),
        };
      } else {
        const reason = approval.data.reason || "Sabab lama sheegin";
        console.log(`❌ Waa la diiday: ${action} - Sababta: ${reason}`);
        return {
          requestId,
          status: "rejected",
          action,
          reason,
          rejectedAt: new Date().toISOString(),
        };
      }
    });

    return result;
  }
);
