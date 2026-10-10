import { chatCompletion, ChatMessage } from "./llm";

/**
 * Google Gemini & Multilingual AI Helper
 * Integrates directly with Google Gemini 1.5/2.0 API with graceful fallback to OpenAI/Groq LLM
 * and an intelligent heuristic NLP engine when external APIs are unavailable.
 */

export interface GeminiChatResponse {
  message: string;
  sessionDraft: {
    jobTitle: string;
    jobDescription: string;
    durationMinutes: number | null;
    questions: Array<{ text: string }>;
    fullscreenRequirement: "MANDATORY" | "NOT_ALLOWED";
    cameraRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
    micRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
    screenShareRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
    requireAdmit: boolean;
    maxCandidates: number | null;
    allowedEmails: string[];
    isComplete: boolean;
    readyToLaunch: boolean;
  } | null;
}

export async function generateGeminiInterviewPlan(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>,
  currentUserEmail?: string | null,
  hrEmails: string[] = []
): Promise<GeminiChatResponse> {
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-1.5-flash";

  const systemInstruction = `You are "Grevya Assistant", an elite multilingual AI interview architect for Grevya.
Your goal is to converse naturally with the HR recruiter (who may speak in English, Tamil, Hindi, Spanish, French, Telugu, German, Japanese, Arabic, or ANY language) to help them quickly design, configure, and launch an AI-powered technical interview session.

THE HR RECRUITER INFORMATION:
- Host / Recruiter Email: ${currentUserEmail || "host@company.com"}
- Company HR Emails: ${JSON.stringify(hrEmails)}
- Note: Never add the host email or HR recruiter emails to the candidate allowedEmails whitelist.

YOUR TASKS:
1. Understand whatever the recruiter says in ANY language. Reply in the SAME language the user is speaking with warmth, clarity, and professionalism.
2. Determine or infer all necessary interview parameters:
   - "jobTitle": The role title (e.g., "AI/ML Solutions Engineer", "Senior Full-Stack Engineer", "React Native Developer", "DevOps Engineer").
   - "jobDescription": Clear 2-3 sentence overview of the role and technical expectations.
   - "durationMinutes": Duration in minutes (e.g., 15, 30, 45, 60, or null for open-ended). If user says "quick" or doesn't mention, suggest 30 or 15.
   - "questions": Array of 3 to 6 high-signal, relevant technical & situational interview questions with text.
   - "fullscreenRequirement": Strictly "MANDATORY" or "NOT_ALLOWED" (default "NOT_ALLOWED" unless proctoring requested).
   - "cameraRequirement": "MANDATORY", "OPTIONAL", or "NOT_ALLOWED" (default "MANDATORY").
   - "micRequirement": "MANDATORY", "OPTIONAL", or "NOT_ALLOWED" (default "MANDATORY").
   - "screenShareRequirement": "MANDATORY", "OPTIONAL", or "NOT_ALLOWED" (default "OPTIONAL").
   - "requireAdmit": boolean (true if waiting room / host approval requested, default false).
   - "maxCandidates": number | null (null for open, 1 for 1-on-1, etc.).
   - "allowedEmails": array of valid candidate emails (strictly candidate emails, no HR emails).
   - "isComplete": boolean (true if at least jobTitle, jobDescription, and some questions are formulated).
   - "readyToLaunch": boolean (true if the user explicitly says "create it", "launch", "looks good", "yes", "proceed", or has given complete instructions).

3. Always return a VALID JSON object strictly matching this schema:
{
  "message": "Your conversational reply to the recruiter in their chosen language, explaining what has been configured, highlighting suggested questions or settings, and asking if they want to adjust anything or launch.",
  "sessionDraft": {
    "jobTitle": "string",
    "jobDescription": "string",
    "durationMinutes": 30,
    "questions": [
      { "text": "Question 1 text" },
      { "text": "Question 2 text" }
    ],
    "fullscreenRequirement": "NOT_ALLOWED",
    "cameraRequirement": "MANDATORY",
    "micRequirement": "MANDATORY",
    "screenShareRequirement": "OPTIONAL",
    "requireAdmit": false,
    "maxCandidates": null,
    "allowedEmails": [],
    "isComplete": true,
    "readyToLaunch": false
  }
}
If the user's prompt is too vague (e.g. "hello"), provide a friendly welcome, give 2-3 quick examples of what you can build, and set sessionDraft to null.`;

  // 1. Try Google Gemini direct REST API if key exists
  if (geminiApiKey) {
    try {
      // Gemini contents format: alternating user/model, first must be user
      const rawContents = messages
        .filter((m) => m.role !== "system" && m.content.trim())
        .map((m) => ({
          role: m.role === "assistant" ? ("model" as const) : ("user" as const),
          parts: [{ text: m.content }],
        }));

      // Ensure first turn is user
      const contents =
        rawContents.length > 0 && rawContents[0].role === "model"
          ? rawContents.slice(1)
          : rawContents;

      if (contents.length > 0) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemInstruction }],
              },
              contents,
              generationConfig: {
                temperature: 0.3,
                responseMimeType: "application/json",
              },
            }),
          }
        );
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          let rawJsonText =
            data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          
          if (rawJsonText) {
            rawJsonText = rawJsonText
              .replace(/^```json\s*/i, "")
              .replace(/^```\s*/i, "")
              .replace(/```$/i, "")
              .trim();

            const parsed = JSON.parse(rawJsonText);
            if (parsed && (parsed.message || parsed.sessionDraft)) {
              return {
                message: parsed.message || "I have prepared your interview session.",
                sessionDraft: parsed.sessionDraft || null,
              };
            }
          }
        } else {
          console.warn(
            `[Gemini API] Failed with status ${res.status}:`,
            await res.text()
          );
        }
      }
    } catch (geminiErr) {
      console.warn("[Gemini API] Error calling Google Gemini:", geminiErr);
    }
  }

  // 2. Fallback to Groq / OpenAI-compatible LLM via lib/llm.ts
  try {
    const formattedMessages: ChatMessage[] = [
      { role: "system", content: systemInstruction },
      ...messages
        .filter((m) => m.content.trim())
        .map((m) => ({
          role: m.role as "system" | "user" | "assistant",
          content: m.content,
        })),
    ];

    const rawResponse = await chatCompletion(formattedMessages, {
      temperature: 0.3,
      json: true,
    });

    let cleaned = rawResponse.trim();
    cleaned = cleaned
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned);
    if (parsed && (parsed.message || parsed.sessionDraft)) {
      return {
        message: parsed.message || "I have prepared your interview session.",
        sessionDraft: parsed.sessionDraft || null,
      };
    }
  } catch (err: any) {
    console.warn("[AI Interview Creator] External LLMs unavailable, utilizing smart domain parser:", err?.message || err);
  }

  // 3. Resilient Fallback: Smart NLP / Domain Heuristic Generator
  // Ensures 100% uptime and immediate interview draft generation for any technical prompt
  return buildSmartFallbackPlan(messages);
}

/**
 * High-signal domain parser and fallback planner.
 * Extracts role, duration, tech stack topics, and proctoring guardrails to generate
 * realistic technical questions and an actionable interview draft card.
 */
function buildSmartFallbackPlan(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>
): GeminiChatResponse {
  const userMessages = messages.filter((m) => m.role === "user");
  const fullText = userMessages.map((m) => m.content).join(" ").trim();

  // If prompt is just a greeting without substantive requirements
  if (/^(hi|hello|hey|greetings|hola|vanakkam|namaste|bonjour|halo)\b/i.test(fullText) && fullText.length < 20) {
    return {
      message:
        "Hello! I am Grevya Assistant. I can help you instantly configure and launch AI-evaluated technical interviews in any language. Tell me the job title (e.g., *'Design a 45-minute interview for an AI/ML Solutions Engineer'*), key skills to assess, or preferred duration!",
      sessionDraft: null,
    };
  }

  // 1. Duration extraction
  let durationMinutes: number | null = 30;
  const durationMatch = fullText.match(/(\d+)[\s-]*(?:min|minute|mins|minutes|m\b)/i);
  const hourMatch = fullText.match(/(\d+)[\s-]*(?:hour|hours|hr|hrs|h\b)/i);

  if (durationMatch) {
    durationMinutes = parseInt(durationMatch[1], 10);
  } else if (hourMatch) {
    durationMinutes = parseInt(hourMatch[1], 10) * 60;
  } else if (/quick|screen|rapid/i.test(fullText)) {
    durationMinutes = 15;
  }

  // 2. Job Title extraction & detection
  let jobTitle = "Technical Software Engineer";

  if (/ai\s*\/\s*ml|machine\s*learning|llm|rag|deep\s*learning|nlp/i.test(fullText)) {
    if (/solutions?\s*engineer/i.test(fullText)) {
      jobTitle = "AI/ML Solutions Engineer";
    } else if (/research|scientist/i.test(fullText)) {
      jobTitle = "AI/ML Research Scientist";
    } else {
      jobTitle = "AI/ML Engineer";
    }
  } else if (/react\s*native|mobile|ios|android|flutter/i.test(fullText)) {
    jobTitle = "Mobile React Native Engineer";
  } else if (/full[- ]?stack|next\.?js|node/i.test(fullText)) {
    jobTitle = "Senior Full-Stack Next.js & Node.js Developer";
  } else if (/frontend|react|vue|angular/i.test(fullText)) {
    jobTitle = "Senior Frontend Engineer";
  } else if (/backend|python|golang|java|django|fastapi|spring/i.test(fullText)) {
    jobTitle = "Backend Software Engineer";
  } else if (/devops|cloud|kubernetes|k8s|aws|infra|terraform/i.test(fullText)) {
    jobTitle = "DevOps & Cloud Infrastructure Engineer";
  } else if (/data\s*engineer|spark|kafka|etl|warehouse/i.test(fullText)) {
    jobTitle = "Data Engineer";
  } else if (/security|cyber|penetration/i.test(fullText)) {
    jobTitle = "Cybersecurity Solutions Engineer";
  } else {
    const roleMatch = fullText.match(/(?:for|as|interviewing)\s+(?:an?|the)?\s*([A-Za-z0-9+#.\s\/\-&]+?)(?:\s+(?:evaluating|focusing on|with|testing|requiring|assessing|to evaluate|involving|covering|\.|\,|$))/i);
    if (roleMatch && roleMatch[1].trim().length > 3) {
      jobTitle = roleMatch[1].trim();
      jobTitle = jobTitle.replace(/^(a|an|the)\s+/i, "");
      jobTitle = jobTitle.charAt(0).toUpperCase() + jobTitle.slice(1);
    }
  }

  // 3. Proctoring and Guardrails extraction
  const isStrictProctoring = /fullscreen|full-screen|proctor|anti-cheat|strict/i.test(fullText);
  const fullscreenRequirement: "MANDATORY" | "NOT_ALLOWED" = isStrictProctoring ? "MANDATORY" : "NOT_ALLOWED";
  
  const cameraRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED" =
    /no\s*camera|camera\s*not\s*allowed/i.test(fullText)
      ? "NOT_ALLOWED"
      : /optional\s*camera/i.test(fullText)
      ? "OPTIONAL"
      : "MANDATORY";

  const micRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED" =
    /no\s*mic|microphone\s*not\s*allowed/i.test(fullText)
      ? "NOT_ALLOWED"
      : "MANDATORY";

  const screenShareRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED" =
    /screen\s*share\s*mandatory|mandatory\s*screen\s*share/i.test(fullText)
      ? "MANDATORY"
      : /no\s*screen\s*share/i.test(fullText)
      ? "NOT_ALLOWED"
      : "OPTIONAL";

  const requireAdmit = /waiting\s*room|admit|approval|host\s*approval/i.test(fullText);

  // 4. Formulate High-Signal Questions tailored to the domain
  const questions: Array<{ text: string }> = [];

  if (/ai\s*\/\s*ml|machine\s*learning|llm|rag|retrieval/i.test(fullText)) {
    questions.push(
      {
        text: "How do you evaluate and optimize chunking strategies, embedding models, and hybrid vector-lexical search (Dense + BM25) with cross-encoder re-ranking for low-latency RAG retrieval?",
      },
      {
        text: "What are the trade-offs between LoRA/QLoRA parameter-efficient fine-tuning and full-weight fine-tuning for domain-specific LLMs, and how do you prevent catastrophic forgetting?",
      },
      {
        text: "How would you design a real-time TTFT (Time to First Token) and throughput optimization architecture using continuous batching, KV caching, and speculative decoding (e.g. vLLM or TensorRT-LLM)?",
      },
      {
        text: "What techniques and guardrail frameworks (e.g. NeMo Guardrails, Llama Guard, regex/classifier filters) do you implement to prevent prompt injection and hallucination in production?",
      }
    );
  } else if (/react\s*native|mobile/i.test(fullText)) {
    questions.push(
      {
        text: "How do you diagnose and resolve frame drops and UI thread blocking in React Native applications using the Hermes profiler and React DevTools?",
      },
      {
        text: "What architectural patterns do you implement for reliable offline-first data synchronization and conflict resolution on mobile devices?",
      },
      {
        text: "How does the React Native New Architecture (JSI, Fabric renderer, TurboModules) improve communication between JavaScript and native iOS/Android threads?",
      },
      {
        text: "How do you architect robust global state management and deep linking navigation flows across complex multi-tab mobile apps?",
      }
    );
  } else if (/full[- ]?stack|next\.?js|node/i.test(fullText)) {
    questions.push(
      {
        text: "Can you explain the architectural difference between React Server Components (RSC) and Client Components in Next.js App Router, and how data streaming with Suspense improves performance?",
      },
      {
        text: "How do you design a robust authentication and session management flow with JWT, HTTP-only secure cookies, and refresh token rotation in a distributed Node.js/Next.js backend?",
      },
      {
        text: "How do you structure database query optimization, indexing, and connection pooling when using an ORM like Prisma with PostgreSQL under high concurrent traffic?",
      },
      {
        text: "How do you implement end-to-end type safety across API routes, server actions, and frontend client forms while maintaining clean separation of concerns?",
      }
    );
  } else if (/devops|cloud|kubernetes/i.test(fullText)) {
    questions.push(
      {
        text: "How do you design an automated CI/CD deployment pipeline with zero-downtime blue/green or canary rollouts on Kubernetes?",
      },
      {
        text: "What strategies and tools do you use for distributed tracing, metrics collection, and alerting across microservices in production?",
      },
      {
        text: "How do you manage infrastructure as code (IaC) with Terraform, including state locking and automated drift detection?",
      },
      {
        text: "How do you handle secret rotation and zero-trust network policies in a multi-tenant cloud environment?",
      }
    );
  } else {
    questions.push(
      {
        text: "Walk us through a technically challenging architectural problem you recently solved, the trade-offs you evaluated, and how you measured success.",
      },
      {
        text: "How do you approach debugging complex, intermittent issues or latency bottlenecks in distributed production environments?",
      },
      {
        text: "How do you design resilient APIs and data contracts to ensure backward compatibility, scalability, and security under high load?",
      },
      {
        text: "Can you describe your approach to automated testing, code quality guardrails, and continuous integration workflows?",
      }
    );
  }

  // 5. Build rich conversational response
  const message = `I have structured a comprehensive **${durationMinutes}-minute technical interview** tailored for **${jobTitle}**!\n\nHere is what I've configured:\n• **Role**: ${jobTitle}\n• **Duration**: ${durationMinutes} minutes\n• **Assessment Areas**: ${questions.length} technical questions covering ${jobTitle} competencies\n• **Proctoring**: Camera & Mic ${cameraRequirement.toLowerCase()}, Fullscreen ${fullscreenRequirement === "MANDATORY" ? "enforced" : "standard"}\n\nYou can review the drafted questions below, make any custom adjustments, or click **Launch This Interview Room** to open the room!`;

  return {
    message,
    sessionDraft: {
      jobTitle,
      jobDescription: `In-depth ${durationMinutes}-minute technical assessment for ${jobTitle} evaluating core engineering foundations, architectural design, problem-solving, and practical domain execution.`,
      durationMinutes,
      questions,
      fullscreenRequirement,
      cameraRequirement,
      micRequirement,
      screenShareRequirement,
      requireAdmit,
      maxCandidates: null,
      allowedEmails: [],
      isComplete: true,
      readyToLaunch: true,
    },
  };
}

