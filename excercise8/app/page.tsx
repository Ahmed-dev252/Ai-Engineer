"use client";

import { useState } from "react";

export default function RealLifeInngestApp() {
  // 1. Order Workflow States
  const [customerEmail, setCustomerEmail] = useState("macmiil@example.com");
  const [amount, setAmount] = useState(120);
  const [scenario, setScenario] = useState("success");

  // 2. Reminder States
  const [reminderMsg, setReminderMsg] = useState("Bixi biilka korontada");
  const [delayMinutes, setDelayMinutes] = useState(1);

  // 3. Approval Workflow States
  const [expenseAction, setExpenseAction] = useState(
    "U dir $5,000 alaab-keenaha",
  );
  const [requestId, setRequestId] = useState("EXP-2026");
  const [rejectReason, setRejectReason] = useState("");
  const [pendingRequest, setPendingRequest] = useState<string | null>(null);

  // UI Status
  const [statusLog, setStatusLog] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const sendEvent = async (eventName: string, data: Record<string, any>) => {
    setLoading(true);
    setStatusLog(`⏳ Diraya: ${eventName}...`);

    try {
      const res = await fetch("/api/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventName, data }),
      });

      const result = await res.json();
      if (result.success) {
        setStatusLog(
          `✅ Event "${eventName}" waa la diray! Ka eeg localhost:8288.`,
        );
        return true;
      } else {
        setStatusLog(`❌ Cilad: ${result.error}`);
        return false;
      }
    } catch (err: any) {
      setStatusLog(`❌ Cilad shabakad: ${err.message}`);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Handler 1: Order Checkout
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;

    await sendEvent("order/created", {
      orderId,
      customerEmail,
      amount: Number(amount),
      inStock: scenario !== "out_of_stock",
      cardStatus:
        scenario === "declined"
          ? "declined"
          : scenario === "network_error"
            ? "network_error"
            : "valid",
    });
  };

  // Handler 2: Reminder
  const handleScheduleReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendEvent("reminder/schedule", {
      message: reminderMsg,
      delayMinutes: Number(delayMinutes),
    });
  };

  // Handler 3: Approval Workflow
  const handleStartApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await sendEvent("workflow/start", {
      requestId,
      action: expenseAction,
    });
    if (ok) setPendingRequest(requestId);
  };

  const handleDecision = async (approved: boolean) => {
    if (!pendingRequest) return;
    const ok = await sendEvent("workflow/approval", {
      requestId: pendingRequest,
      approved,
      reason: approved ? undefined : rejectReason || "Miisaaniyadda kuma jirto",
    });

    if (ok) {
      setPendingRequest(null);
      setRejectReason("");
      setRequestId(`EXP-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">
              Enterprise Workflow System
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Multi-Step, Non-Retriable Errors, Delays, iyo Human-in-the-Loop
              Approval
            </p>
          </div>
          <a
            href="http://localhost:8288"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-lg text-sm font-medium border border-slate-700 w-fit"
          >
            Fur Inngest Dashboard (8288) ↗
          </a>
        </div>

        {/* Status Alert */}
        {statusLog && (
          <div className="p-4 rounded-xl bg-slate-900 border border-indigo-500/40 text-sm font-mono text-indigo-200">
            {statusLog}
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* CARD 1: ORDER & PAYMENT */}
          <section className="bg-slate-900 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-sky-400">
                  1. Dalab & Lacag-bixin
                </h2>
                <span className="text-[11px] bg-sky-950 text-sky-300 px-2 py-0.5 rounded-full">
                  Multi-step + NonRetriable
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Wuxuu hubiyaa bakhaarka, lacagta ayuu jaraa, 10s ayuu sugaa, ka
                dibna rasiid ayuu diraa.
              </p>

              <form
                id="order-form"
                onSubmit={handleCreateOrder}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Email-ka Macmiilka
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Qiimaha Dalabka ($)
                  </label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Xaaladda Tijaabada (Test Scenario)
                  </label>
                  <select
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="success">
                      ✅ Lacag sax ah (Complete Flow)
                    </option>
                    <option value="declined">
                      🛑 Kaarka waa la diiday (NonRetriableError)
                    </option>
                    <option value="out_of_stock">
                      🛑 Alaabtu way dhammaatay (NonRetriableError)
                    </option>
                    <option value="network_error">
                      🔄 Cilad Shabakad (Auto-Retry 2x)
                    </option>
                  </select>
                </div>
              </form>
            </div>

            <button
              form="order-form"
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-lg text-sm font-semibold transition cursor-pointer"
            >
              Dir Dalabka (Process Order)
            </button>
          </section>

          {/* CARD 2: REMINDER */}
          <section className="bg-slate-900 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-indigo-400">
                  2. Xasuusinta Biilasha
                </h2>
                <span className="text-[11px] bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded-full">
                  step.sleep
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Wuxuu sugayaa waqtiga loo qabtay ka hor inta uusan dirin
                fariinta xasuusinta.
              </p>

              <form
                id="reminder-form"
                onSubmit={handleScheduleReminder}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Fariinta Xasuusinta
                  </label>
                  <input
                    type="text"
                    required
                    value={reminderMsg}
                    onChange={(e) => setReminderMsg(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Daqiiqadaha Sugitaanka
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={delayMinutes}
                    onChange={(e) => setDelayMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                
          <button
            form="reminder-form"
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg text-sm font-semibold transition cursor-pointer"
          >
            Ballami Xasuusin
          </button>
              </form>
            </div>
          </section>

      {/* CARD 3: APPROVAL WORKFLOW */}
<section className="bg-slate-900 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-5">
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-bold text-emerald-400">
        3. Oggolaanshaha Maamulka
      </h2>
      <span className="text-[11px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded-full">
        waitForEvent (1m)
      </span>
    </div>
    <p className="text-xs text-slate-400">
      Wuxuu hakad gelinayaa shaqada ilaa maamuluhu ka aqbalo ama diido 1
      daqiiqo gudaheed.
    </p>

    {!pendingRequest ? (
      <form onSubmit={handleStartApproval} className="space-y-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Lambarka Codsiga (Request ID)
          </label>
          <input
            type="text"
            required
            value={requestId}
            onChange={(e) => setRequestId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 font-mono focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Codsiga Kharashka / Falka
          </label>
          <input
            type="text"
            required
            value={expenseAction}
            onChange={(e) => setExpenseAction(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm font-semibold transition cursor-pointer mt-4"
        >
          {loading ? "Diraya..." : "Dir Codsiga Oggolaanshaha"}
        </button>
      </form>
    ) : (
      <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-amber-500/40">
        <div className="text-xs">
          <span className="text-amber-400 font-semibold block">
            ⏳ Sugaya Go&apos;aanka Maamulaha ({pendingRequest})
          </span>
          <p className="text-slate-300 mt-1">{expenseAction}</p>
        </div>

        <input
          type="text"
          placeholder="Sababta diidmada (haddii aad diiddo)"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-700 focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDecision(true)}
            className="py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            ✅ Aqbal (Approve)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDecision(false)}
            className="py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            ❌ Diid (Reject)
          </button>
        </div>
      </div>
    )}
  </div>
</section>


        </div>
      </div>
    </main>
  );
}
