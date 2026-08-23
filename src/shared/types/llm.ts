export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

// Emitted while the assistant runs an agentic turn: 'text' chunks stream the
// visible reply, 'action' events report a tool the assistant just executed
// (navigate, fill fields, click...) so the chat UI can show what happened.
export interface AgentEvent {
  type: 'text' | 'action'
  text?: string
  actionLabel?: string
}
