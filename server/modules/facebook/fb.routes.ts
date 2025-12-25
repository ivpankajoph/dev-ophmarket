import { Router } from "express";
import * as controller from "./fb.controller";
import FlowLog from "./flow.model.ts";
import axios from "axios";

const router = Router();

const GRAPH = `https://graph.facebook.com/v19.0`;

export async function createFlow(
  name: string,
  category: string,
  WABA_ID: string,
  META_TOKEN: string
): Promise<string> {
  const res = await axios.post(
    `${GRAPH}/${WABA_ID}/flows`,
    {
      name,
      categories: [category],
    },
    {
      headers: {
        Authorization: `Bearer ${META_TOKEN}`,
      },
    }
  );

  return res.data.id;
}

export function transformToMetaScreens(elements: any[]) {
  const children: any[] = [];

  elements.forEach((el) => {
    switch (el.type) {
      case "header":
        children.push({
          type: "TextHeading",
          text: el.config.text,
        });
        break;

      case "textfield":
        children.push({
          type: "TextInput",
          name: sanitize(el.config.label),
          label: el.config.label,
          required: el.config.required || false,
        });
        break;

      case "textarea":
        children.push({
          type: "TextArea",
          name: sanitize(el.config.label),
          label: el.config.label,
        });
        break;

      case "select":
        children.push({
          type: "Dropdown",
          name: sanitize(el.config.label),
          label: el.config.label,
          options: el.config.options.split("\n").map((o: string) => ({
            id: sanitize(o),
            title: o,
          })),
        });
        break;
    }
  });

  // Footer is REQUIRED
  children.push({
    type: "Footer",
    label: "Submit",
    "on-click-action": { name: "complete" },
  });

  return {
    screens: [
      {
        id: "main_screen",
        title: "Form",
        layout: {
          type: "SingleColumnLayout",
          children,
        },
      },
    ],
  };
}

export async function uploadScreens(flowId: string, screens: any) {
  await axios.post(`${GRAPH}/${flowId}/screens`, screens, {
    headers: {
      Authorization: `Bearer ${process.env.META_TOKEN}`,
    },
  });
}

export async function publishFlow(flowId: string, META_TOKEN: string) {
  await axios.post(
    `${GRAPH}/${flowId}/publish`,
    {},
    {
      headers: {
        Authorization: `Bearer ${META_TOKEN}`,
      },
    }
  );
}

function sanitize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_");
}

router.post("/forms/sync", controller.syncForms);
router.get("/forms", controller.listForms);
router.get("/forms/:id", controller.getForm);
router.post("/forms/:formId/:userId/sync-leads", controller.syncLeads);
router.get("/leads", controller.listLeads);
router.get("/leads/:id", controller.getLead);

router.post("/flow", (req, res) => {
  const response = {
    version: "1.0",
    data: {},
  };

  console.log("Received Flow Request:", req.body);

  const base64Response = Buffer.from(JSON.stringify(response)).toString(
    "base64"
  );

  res.setHeader("Content-Type", "text/plain");
  res.status(200).send(base64Response);
});

router.post("/flow-handler", async (req, res) => {
  try {
    const flowData = req.body;

    // Extract useful fields
    const wa_id = flowData?.user?.wa_id || null;
    const phone = flowData?.user?.phone || null;
    const flow_id = flowData?.flow_id || "unknown_flow";
    const step = flowData?.step || "unknown_step";

    const input =
      flowData?.step_data?.selected_option ||
      flowData?.step_data?.input_text ||
      null;

    // ---- Save to MongoDB ----
    await FlowLog.create({
      wa_id,
      phone,
      flow_id,
      step,
      input,
      raw_data: flowData,
    });

    console.log("Saved Flow Entry:", input);

    // ---- Response back to WhatsApp Flow ----
    return res.json({
      version: "1.0",
      data: {
        message: `Stored successfully! You entered: ${input}`,
        next_step: "SUCCESS_SCREEN",
      },
    });
  } catch (err) {
    console.error("Flow Error:", err);

    return res.status(500).json({
      version: "1.0",
      data: {
        message: "Database Error! Try again.",
        next_step: "ERROR_SCREEN",
      },
    });
  }
});

router.post("/create-flow", async (req, res) => {
  const { flowName, category, elements, WABA_ID, META_TOKEN } = req.body;

  try {
    const flowId = await createFlow(flowName, category, WABA_ID, META_TOKEN);
    const screens = transformToMetaScreens(elements);
    await uploadScreens(flowId, screens);
    // await publishFlow(flowId);

    res.json({ success: true, flowId });
  } catch (err: any) {
    res.status(400).json({
      error: err.response?.data || err.message,
    });
  }
});

export default router;
