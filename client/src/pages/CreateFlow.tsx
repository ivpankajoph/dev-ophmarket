import React, { useEffect, useState } from "react";
import { Plus, X, GripVertical, RefreshCw, Info } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";

// Define types
interface FormElementConfig {
  text?: string;
  label?: string;
  placeholder?: string;
  options?: string;
  required?: boolean;
}

interface FormElement {
  id: number;
  type: string;
  label: string;
  config: FormElementConfig;
}

const WhatsAppFlowBuilder = () => {
  const [flowName, setFlowName] = useState("");
  const [screenName, setScreenName] = useState("");
  const [flowCategory, setFlowCategory] = useState("SIGN_UP");
  const [replyMessage, setReplyMessage] = useState("");
  const [formElements, setFormElements] = useState<FormElement[]>([]);
  const [draggedItem, setDraggedItem] = useState<{
    type: string;
    label: string;
    icon: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true; // Prevent state updates if component unmounts

    const fetchUserDataAndKeys = async () => {
      try {
        const userDataString = localStorage.getItem("whatsapp_auth_user");
        if (!userDataString) {
          if (isMounted) {
            setError("User not logged in");
            setLoading(false);
          }
          return;
        }

        const userData = JSON.parse(userDataString);
        const userId = userData.id;

        // Fetch Page ID
        const pageIdRes = await fetch(
          `/api/integrations/key?key=FB_PAGE_ID&userId=${userId}`
        );
        if (!pageIdRes.ok) throw new Error("Failed to fetch FB_PAGE_ID");
        const { value: FB_PAGE_ID } = await pageIdRes.json();

        // Fetch Access Token
        const tokenRes = await fetch(
          `/api/integrations/key?key=FB_PAGE_ACCESS_TOKEN&userId=${userId}`
        );
        if (!tokenRes.ok)
          throw new Error("Failed to fetch FB_PAGE_ACCESS_TOKEN");
        const { value: FB_PAGE_ACCESS_TOKEN } = await tokenRes.json();

        // Update state only if component is still mounted
        if (isMounted) {
          setPageId(FB_PAGE_ID);
          setAccessToken(FB_PAGE_ACCESS_TOKEN);
          setLoading(false);
        }
      } catch (err: unknown) {
        console.error("Error fetching integration keys:", err);
        if (isMounted) {
          let message = "Failed to load integration data.";
          if (err instanceof Error && err.message) {
            message = err.message;
          } else if (typeof err === "string") {
            message = err;
          } else {
            try {
              message = JSON.stringify(err);
            } catch {
              // ignore serialization errors
            }
          }
          setError(message);
          setLoading(false);
        }
      }
    };

    fetchUserDataAndKeys();

    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, []); 

  const categories = [
    "SIGN_UP",
    "SIGN_IN",
    "APPOINTMENT_BOOKING",
    "LEAD_GENERATION",
    "CONTACT_US",
    "CUSTOMER_SUPPORT",
  ];

  const availableElements = [
    { type: "header", label: "Header", icon: "H" },
    { type: "textfield", label: "Text Field", icon: "📝" },
    { type: "textarea", label: "Text Area", icon: "📄" },
    { type: "checkbox", label: "Checkbox Group", icon: "☑" },
    { type: "radio", label: "Radio Group", icon: "⊙" },
    { type: "select", label: "Select", icon: "▼" },
    { type: "datefield", label: "Date Field", icon: "📅" },
    { type: "button", label: "Submit Button", icon: "→" },
  ];

  const handleDragStart = (element: {
    type: string;
    label: string;
    icon: string;
  }) => {
    setDraggedItem(element);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (draggedItem) {
      const newElement: FormElement = {
        id: Date.now(),
        type: draggedItem.type,
        label: draggedItem.label,
        config: {},
      };
      setFormElements((prev) => [...prev, newElement]);
      setDraggedItem(null);
    }
  };

  const handleSubmit = async () => {
    if (!flowName.trim() || !screenName.trim()) {
      alert("Please fill in Flow Name and Screen Unique Name.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/flow/create-flow", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          flowName,
          screenName,
          category: flowCategory,
          replyMessage,
          elements: formElements,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert("Flow created successfully!");
        // Optionally reset form after success
        // handleClear();
      } else {
        const errorMsg = data.error || "Failed to create flow.";
        setSubmitError(errorMsg);
        alert("Error: " + errorMsg);
      }
    } catch (error) {
      console.error("Submission error:", error);
      const errorMsg = "Network error. Please try again.";
      setSubmitError(errorMsg);
      alert(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const addElement = () => {
    const newElement: FormElement = {
      id: Date.now(),
      type: "button",
      label: "Submit Button",
      config: { text: "Submit" },
    };
    setFormElements((prev) => [...prev, newElement]);
  };

  const removeElement = (id: number) => {
    setFormElements((prev) => prev.filter((el) => el.id !== id));
  };

  const updateElement = (
    id: number,
    field: keyof FormElementConfig,
    value: string | boolean
  ) => {
    setFormElements((prev) =>
      prev.map((el) =>
        el.id === id ? { ...el, config: { ...el.config, [field]: value } } : el
      )
    );
  };

  const renderElementConfig = (element: FormElement) => {
    const { type, config } = element;
    switch (type) {
      case "header":
        return (
          <input
            type="text"
            placeholder="Enter header text"
            value={config.text || ""}
            onChange={(e) => updateElement(element.id, "text", e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );
      case "textfield":
      case "textarea":
        return (
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Label"
              value={config.label || ""}
              onChange={(e) =>
                updateElement(element.id, "label", e.target.value)
              }
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              placeholder="Placeholder"
              value={config.placeholder || ""}
              onChange={(e) =>
                updateElement(element.id, "placeholder", e.target.value)
              }
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <label className="flex items-center text-sm">
              <input
                type="checkbox"
                checked={!!config.required}
                onChange={(e) =>
                  updateElement(element.id, "required", e.target.checked)
                }
                className="mr-2"
              />
              Required
            </label>
          </div>
        );
      case "checkbox":
      case "radio":
      case "select":
        return (
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Label"
              value={config.label || ""}
              onChange={(e) =>
                updateElement(element.id, "label", e.target.value)
              }
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <textarea
              placeholder="Options (one per line)"
              value={config.options || ""}
              onChange={(e) =>
                updateElement(element.id, "options", e.target.value)
              }
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
            <label className="flex items-center text-sm">
              <input
                type="checkbox"
                checked={!!config.required}
                onChange={(e) =>
                  updateElement(element.id, "required", e.target.checked)
                }
                className="mr-2"
              />
              Required
            </label>
          </div>
        );
      case "datefield":
        return (
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Label"
              value={config.label || ""}
              onChange={(e) =>
                updateElement(element.id, "label", e.target.value)
              }
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <label className="flex items-center text-sm">
              <input
                type="checkbox"
                checked={!!config.required}
                onChange={(e) =>
                  updateElement(element.id, "required", e.target.checked)
                }
                className="mr-2"
              />
              Required
            </label>
          </div>
        );
      case "button":
        return (
          <input
            type="text"
            placeholder="Button text"
            value={config.text || ""}
            onChange={(e) => updateElement(element.id, "text", e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );
      default:
        return null;
    }
  };

  const handleClear = () => {
    setFlowName("");
    setScreenName("");
    setFlowCategory("SIGN_UP");
    setReplyMessage("");
    setFormElements([]);
    setSubmitError(null);
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <h1 className="text-2xl font-semibold text-gray-800">
            WhatsApp Flows Form
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Create WhatsApp Flows Form
          </p>
          <p className="text-xs text-red-500 mt-2">
            *Do not use any copy-paste formatted text in label names
          </p>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Form Configuration */}
            <div className="lg:col-span-2 space-y-6">
              {/* Flow Name */}
              <div>
                <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                  FLOW NAME
                  <Info className="w-4 h-4 ml-1 text-blue-500" />
                </label>
                <input
                  type="text"
                  placeholder="Any name to identify it later"
                  value={flowName}
                  onChange={(e) => setFlowName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Screen Unique Name */}
              <div>
                <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                  SCREEN UNIQUE NAME
                  <Info className="w-4 h-4 ml-1 text-blue-500" />
                </label>
                <input
                  type="text"
                  value={screenName}
                  onChange={(e) => setScreenName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Reply Message */}
              <div>
                <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                  REPLY SENT AFTER FORM SUBMIT
                  <Info className="w-4 h-4 ml-1 text-blue-500" />
                </label>
                <select
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Please select reply message</option>
                  <option value="thank_you">
                    Thank you for your submission
                  </option>
                  <option value="confirmation">
                    We've received your information
                  </option>
                  <option value="custom">Custom message</option>
                </select>
              </div>

              {/* Form Builder Area */}
              <div className="bg-white border-2 border-dashed border-gray-300 rounded-lg p-6 min-h-96">
                <div className="flex justify-between items-center mb-4">
                  <button
                    onClick={addElement}
                    className="flex items-center text-blue-600 text-sm font-medium hover:text-blue-700"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    ADD
                  </button>
                  <button
                    onClick={() => setFormElements([])}
                    className="flex items-center text-blue-600 text-sm font-medium hover:text-blue-700"
                  >
                    <RefreshCw className="w-4 h-4 mr-1" />
                    REFRESH
                  </button>
                </div>

                {formElements.length === 0 ? (
                  <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className="flex items-center justify-center h-64 text-gray-400"
                  >
                    Drag a field from the right to this area
                  </div>
                ) : (
                  <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className="space-y-3"
                  >
                    {formElements.map((element) => (
                      <div
                        key={element.id}
                        className="bg-gray-50 border border-gray-200 rounded-md p-4 hover:border-blue-400 transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <GripVertical className="w-5 h-5 text-gray-400" />
                          <span className="flex-1 text-sm font-semibold text-gray-700">
                            {element.label}
                          </span>
                          <button
                            onClick={() => removeElement(element.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="ml-7">
                          {renderElementConfig(element)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={handleClear}
                  className="px-6 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors font-medium"
                >
                  Clear
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className={`px-6 py-2 rounded-md font-medium transition-colors ${
                    isSubmitting
                      ? "bg-blue-400 cursor-not-allowed"
                      : "bg-blue-500 hover:bg-blue-600 text-white"
                  }`}
                >
                  {isSubmitting ? "Creating..." : "Create Flow"}
                </button>
              </div>

              {/* Error Display */}
              {submitError && (
                <div className="text-red-500 text-sm p-2 bg-red-50 rounded">
                  {submitError}
                </div>
              )}
            </div>

            {/* Right Column - Flow Category & Elements */}
            <div className="space-y-6">
              {/* Flow Category */}
              <div>
                <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                  FLOW CATEGORY
                  <Info className="w-4 h-4 ml-1 text-blue-500" />
                </label>
                <select
                  value={flowCategory}
                  onChange={(e) => setFlowCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Available Elements */}
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-4">
                  Available Elements
                </h3>
                <div className="space-y-2">
                  {availableElements.map((element) => (
                    <div
                      key={element.type}
                      draggable
                      onDragStart={() => handleDragStart(element)}
                      className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-md cursor-move hover:bg-blue-50 hover:border-blue-300 transition-colors"
                    >
                      <span className="text-lg">{element.icon}</span>
                      <span className="text-sm font-medium text-gray-700">
                        {element.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default WhatsAppFlowBuilder;
