import { NonRetriableError } from "inngest";
import { inngest } from "../client";

export const orderWorkflow = inngest.createFunction(
  {
    id: "process-customer-order",
    triggers: { event: "order/created" },
    retries: 2, // Haddii cilad farsamo dhacdo 2 jeer ayuu ku celinayaa
  },
  async ({ event, step }) => {
    const { orderId, customerEmail, amount, cardStatus, inStock } = event.data;

    // STEP 1: Multi-step - Hubi in alaabtu taallo bakhaarka
    const inventory = await step.run("check-inventory", async () => {
      if (!inStock) {
        // Non-Retriable: Alaab ma taallo, looma baahna in mar kale la isku dayo
        throw new NonRetriableError(
          `Alaabta dalabka ${orderId} way dhammaatay (Out of Stock).`
        );
      }
      return { verified: true, warehouse: "Mogadishu-Hub-1" };
    });

    // STEP 2: Multi-step - Ka jar lacagta macmiilka
    const payment = await step.run("charge-payment", async () => {
      if (cardStatus === "declined") {
        // Non-Retriable: Kaarka waa la diiday, retry ha samayn
        throw new NonRetriableError(
          `Lacag-bixinta waa la diiday (Card Declined) dalabka ${orderId}.`
        );
      }

      if (cardStatus === "network_error") {
        // Error caadi ah: Inngest dib ayuu u tijaabin doonaa (Retry)
        throw new Error("Xiriirka bangiga ayaa go'ay, dib ayaa loo tijaabinayaa...");
      }

      return {
        transactionId: `TXN-${Date.now()}`,
        amountCharged: amount,
        status: "paid",
      };
    });

    // STEP 3: Delay Step - Sug 10 ilbiriqsi ka hor inta aan rasiidka la dirin
    await step.sleep("wait-before-receipt", "10s");

    // STEP 4: Multi-step - U dir rasiidka iyo xaqiijinta dalabka
    const receipt = await step.run("send-email-receipt", async () => {
      console.log(`📧 Rasiidka $${amount} waxaa loo diray ${customerEmail}`);
      return {
        sentTo: customerEmail,
        orderId,
        transactionId: payment.transactionId,
        warehouse: inventory.warehouse,
        completedAt: new Date().toISOString(),
      };
    });

    return receipt;
  }
);
