'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useRAGKnowledgeBase } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import {
  MessageSquare, Mail, Globe, Search, Send, Plus, Trash2, RefreshCw,
  Settings, BarChart3, Users, Clock, CheckCircle, AlertTriangle,
  ArrowUp, ArrowDown, Bot, User, Loader2, ChevronRight,
  FileText, Upload, Database, Activity, Zap, Shield, Star,
  Brain, Headphones, MessageCircle, Phone,
  BookOpen, AlertCircle, ChevronDown
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts'

// ---- Constants ----
const COORDINATOR_AGENT_ID = '69890200088744b32a9829ab'
const KNOWLEDGE_AGENT_ID = '698901aa903d92af80cccd10'
const RESPONSE_AGENT_ID = '698901bf903d92af80cccd11'
const ESCALATION_AGENT_ID = '698901d57b0e3eacc4301938'
const RAG_ID = '6989019fde7de278e55d2d60'

// ---- Types ----
interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  channel?: string
  escalationNeeded?: boolean
  escalationPriority?: string
  actionsTaken?: string[]
  suggestedFollowups?: string[]
  knowledgeFound?: boolean
}

interface Conversation {
  id: string
  customerName: string
  preview: string
  channel: 'chat' | 'email' | 'social' | 'phone'
  sentiment: 'positive' | 'neutral' | 'negative'
  timestamp: string
  unread: boolean
  messages: ChatMessage[]
}

type ScreenView = 'conversations' | 'knowledge' | 'analytics'

// ---- Mock Data ----
const SAMPLE_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    customerName: 'Sarah Mitchell',
    preview: 'Having trouble logging into my account...',
    channel: 'chat',
    sentiment: 'negative',
    timestamp: '2 min ago',
    unread: true,
    messages: [
      { id: 'm1', role: 'user', content: 'Hi, I have been having trouble logging into my account. I have tried resetting my password but the reset email never arrives. Can you help?', timestamp: '10:32 AM', channel: 'chat' },
      { id: 'm2', role: 'assistant', content: 'I am sorry to hear you are having trouble logging in. Let me help you with that. First, could you verify the email address associated with your account? Sometimes reset emails go to spam folders.', timestamp: '10:33 AM', knowledgeFound: true, escalationNeeded: false, actionsTaken: ['Retrieved troubleshooting steps', 'Generated empathetic response'], suggestedFollowups: ['Check spam folder', 'Verify email address'] },
    ],
  },
  {
    id: 'conv-2',
    customerName: 'James Rodriguez',
    preview: 'When will my order #4521 be delivered?',
    channel: 'email',
    sentiment: 'neutral',
    timestamp: '15 min ago',
    unread: true,
    messages: [
      { id: 'm3', role: 'user', content: 'Hello, I placed order #4521 three days ago and I still have not received any tracking information. When will my order be delivered?', timestamp: '10:15 AM', channel: 'email' },
      { id: 'm4', role: 'assistant', content: 'Thank you for reaching out about order #4521. I can see your order is currently being prepared for shipment. You should receive tracking information within the next 24 hours.', timestamp: '10:17 AM', knowledgeFound: true, escalationNeeded: false, actionsTaken: ['Looked up order status', 'Generated email response'], suggestedFollowups: ['Send tracking link', 'Follow up in 24 hours'] },
    ],
  },
  {
    id: 'conv-3',
    customerName: 'Emily Chen',
    preview: 'I want a refund for my damaged product',
    channel: 'social',
    sentiment: 'negative',
    timestamp: '32 min ago',
    unread: false,
    messages: [
      { id: 'm5', role: 'user', content: 'I received my package today and the product is completely damaged! This is the second time this has happened. I demand a full refund immediately!', timestamp: '9:58 AM', channel: 'social' },
      { id: 'm6', role: 'assistant', content: 'I sincerely apologize for the damaged product and understand your frustration, especially since this has happened before. I have escalated your case to our senior support team for priority handling. A refund will be processed within 3-5 business days.', timestamp: '10:00 AM', knowledgeFound: true, escalationNeeded: true, escalationPriority: 'high', actionsTaken: ['Identified repeat issue', 'Escalated to senior support', 'Initiated refund process'], suggestedFollowups: ['Process refund', 'Send replacement', 'Investigate shipping issues'] },
    ],
  },
  {
    id: 'conv-4',
    customerName: 'Michael Torres',
    preview: 'How do I upgrade my subscription plan?',
    channel: 'chat',
    sentiment: 'positive',
    timestamp: '1 hr ago',
    unread: false,
    messages: [
      { id: 'm7', role: 'user', content: 'Hi there! I am really enjoying the service and would like to upgrade to the premium plan. How do I do that?', timestamp: '9:30 AM', channel: 'chat' },
      { id: 'm8', role: 'assistant', content: 'Great to hear you are enjoying the service! You can upgrade your plan by navigating to Settings > Subscription > Upgrade Plan. The premium plan includes additional features like priority support and advanced analytics.', timestamp: '9:31 AM', knowledgeFound: true, escalationNeeded: false, actionsTaken: ['Retrieved upgrade instructions', 'Generated helpful response'], suggestedFollowups: ['Share upgrade link', 'Explain premium features'] },
    ],
  },
  {
    id: 'conv-5',
    customerName: 'Lisa Patel',
    preview: 'Need help with API integration docs',
    channel: 'email',
    sentiment: 'neutral',
    timestamp: '2 hr ago',
    unread: false,
    messages: [
      { id: 'm9', role: 'user', content: 'I am a developer trying to integrate your API into our application. The documentation seems outdated. Could you provide updated API reference materials?', timestamp: '8:45 AM', channel: 'email' },
    ],
  },
]

const ANALYTICS_CHANNEL_DATA = [
  { name: 'Chat', tickets: 342, resolved: 298, avgTime: 4.2 },
  { name: 'Email', tickets: 256, resolved: 231, avgTime: 12.5 },
  { name: 'Social', tickets: 187, resolved: 156, avgTime: 6.8 },
  { name: 'Phone', tickets: 124, resolved: 118, avgTime: 8.1 },
]

const ANALYTICS_TREND_DATA = [
  { day: 'Mon', satisfaction: 87, volume: 145 },
  { day: 'Tue', satisfaction: 89, volume: 162 },
  { day: 'Wed', satisfaction: 85, volume: 178 },
  { day: 'Thu', satisfaction: 91, volume: 155 },
  { day: 'Fri', satisfaction: 88, volume: 140 },
  { day: 'Sat', satisfaction: 92, volume: 98 },
  { day: 'Sun', satisfaction: 90, volume: 76 },
]

const TOPIC_DATA = [
  { name: 'Account Access', value: 28, color: 'hsl(230, 85%, 55%)' },
  { name: 'Billing', value: 22, color: 'hsl(142, 71%, 45%)' },
  { name: 'Shipping', value: 18, color: 'hsl(45, 93%, 47%)' },
  { name: 'Product Issues', value: 15, color: 'hsl(280, 65%, 55%)' },
  { name: 'Technical', value: 12, color: 'hsl(340, 75%, 55%)' },
  { name: 'Other', value: 5, color: 'hsl(220, 30%, 70%)' },
]

const AGENT_PERFORMANCE = [
  { name: 'AI Assistant', resolved: 682, avgResponse: '0.8s', satisfaction: 91, escalationRate: '12%' },
  { name: 'Support Team A', resolved: 245, avgResponse: '3.2 min', satisfaction: 88, escalationRate: '8%' },
  { name: 'Support Team B', resolved: 198, avgResponse: '4.1 min', satisfaction: 86, escalationRate: '15%' },
  { name: 'Senior Agents', resolved: 87, avgResponse: '2.5 min', satisfaction: 94, escalationRate: '3%' },
]

// ---- Helper Functions ----
function getChannelIcon(channel: string) {
  switch (channel) {
    case 'chat': return <MessageCircle className="h-3.5 w-3.5" />
    case 'email': return <Mail className="h-3.5 w-3.5" />
    case 'social': return <Globe className="h-3.5 w-3.5" />
    case 'phone': return <Phone className="h-3.5 w-3.5" />
    default: return <MessageSquare className="h-3.5 w-3.5" />
  }
}

function getSentimentColor(sentiment: string) {
  switch (sentiment) {
    case 'positive': return 'bg-green-400'
    case 'neutral': return 'bg-amber-400'
    case 'negative': return 'bg-red-400'
    default: return 'bg-gray-400'
  }
}

function getChannelBadgeStyle(channel: string) {
  switch (channel) {
    case 'chat': return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'email': return 'bg-purple-50 text-purple-700 border-purple-200'
    case 'social': return 'bg-pink-50 text-pink-700 border-pink-200'
    case 'phone': return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    default: return 'bg-gray-50 text-gray-700 border-gray-200'
  }
}

function generateId() {
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

// ---- Sidebar Navigation Component ----
function SidebarNav({ activeScreen, onNavigate }: { activeScreen: ScreenView; onNavigate: (s: ScreenView) => void }) {
  const navItems: { id: ScreenView; icon: React.ReactNode; label: string }[] = [
    { id: 'conversations', icon: <MessageSquare className="h-5 w-5" />, label: 'Conversations' },
    { id: 'knowledge', icon: <BookOpen className="h-5 w-5" />, label: 'Knowledge' },
    { id: 'analytics', icon: <BarChart3 className="h-5 w-5" />, label: 'Analytics' },
  ]

  return (
    <div className="w-[68px] hover:w-[220px] transition-all duration-300 group flex flex-col bg-white/80 backdrop-blur-xl border-r border-border/50 overflow-hidden shrink-0">
      <div className="flex items-center gap-3 px-4 py-5 border-b border-border/50">
        <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
          <Headphones className="h-5 w-5 text-white" />
        </div>
        <span className="text-sm font-semibold tracking-tight whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">OmniChannel Hub</span>
      </div>
      <nav className="flex-1 py-3 px-2 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-left ${activeScreen === item.id ? 'bg-primary text-white shadow-md shadow-primary/25' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
          >
            <span className="shrink-0">{item.icon}</span>
            <span className="text-sm font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="px-2 py-3 border-t border-border/50">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-all duration-200">
          <Settings className="h-5 w-5 shrink-0" />
          <span className="text-sm font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">Settings</span>
        </button>
      </div>
    </div>
  )
}

// ---- Conversations Screen ----
function ConversationsScreen({
  sampleMode,
  conversations,
  setConversations,
  activeConvId,
  setActiveConvId,
  activeAgentId,
  setActiveAgentId,
}: {
  sampleMode: boolean
  conversations: Conversation[]
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>
  activeConvId: string | null
  setActiveConvId: (id: string | null) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [channelFilter, setChannelFilter] = useState('all')
  const [chatInput, setChatInput] = useState('')
  const [sending, setSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const activeConversation = conversations.find(c => c.id === activeConvId) ?? null

  const filteredConversations = conversations.filter(c => {
    const matchChannel = channelFilter === 'all' || c.channel === channelFilter
    const matchSearch = !searchQuery || c.customerName.toLowerCase().includes(searchQuery.toLowerCase()) || c.preview.toLowerCase().includes(searchQuery.toLowerCase())
    return matchChannel && matchSearch
  })

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [activeConversation?.messages?.length])

  const handleSendMessage = useCallback(async () => {
    if (!chatInput.trim() || sending) return
    const message = chatInput.trim()
    setChatInput('')
    setSending(true)
    setActiveAgentId(COORDINATOR_AGENT_ID)

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel: activeConversation?.channel ?? 'chat',
    }

    if (activeConvId) {
      setConversations(prev => prev.map(c => c.id === activeConvId ? { ...c, messages: [...c.messages, userMsg], preview: message.slice(0, 60) } : c))
    } else {
      const newConv: Conversation = {
        id: generateId(),
        customerName: 'You',
        preview: message.slice(0, 60),
        channel: 'chat',
        sentiment: 'neutral',
        timestamp: 'Just now',
        unread: false,
        messages: [userMsg],
      }
      setConversations(prev => [newConv, ...prev])
      setActiveConvId(newConv.id)
    }

    try {
      const result = await callAIAgent(message, COORDINATOR_AGENT_ID)
      const convId = activeConvId ?? conversations[0]?.id
      if (result?.success && result?.response?.status === 'success') {
        const agentResult = result?.response?.result as any
        const responseText = agentResult?.data?.response_text ?? agentResult?.summary ?? 'I received your message and am processing it.'
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: responseText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          channel: agentResult?.data?.channel ?? 'web_chat',
          escalationNeeded: agentResult?.data?.escalation_needed ?? false,
          escalationPriority: agentResult?.data?.escalation_priority ?? 'none',
          knowledgeFound: agentResult?.data?.knowledge_found ?? false,
          actionsTaken: Array.isArray(agentResult?.data?.actions_taken) ? agentResult.data.actions_taken : [],
          suggestedFollowups: Array.isArray(agentResult?.data?.suggested_followups) ? agentResult.data.suggested_followups : [],
        }
        setConversations(prev => prev.map(c => c.id === (activeConvId ?? convId) ? { ...c, messages: [...c.messages, assistantMsg] } : c))
      } else {
        const errorMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: result?.response?.message ?? 'Sorry, I encountered an issue processing your request. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
        setConversations(prev => prev.map(c => c.id === (activeConvId ?? convId) ? { ...c, messages: [...c.messages, errorMsg] } : c))
      }
    } catch {
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: 'A network error occurred. Please check your connection and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setConversations(prev => prev.map(c => c.id === activeConvId ? { ...c, messages: [...c.messages, errorMsg] } : c))
    } finally {
      setSending(false)
      setActiveAgentId(null)
    }
  }, [chatInput, sending, activeConvId, activeConversation, setConversations, setActiveConvId, setActiveAgentId, conversations])

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Conversation List Panel */}
      <div className="w-[340px] border-r border-border/50 flex flex-col bg-white/40 backdrop-blur-sm shrink-0">
        <div className="p-4 border-b border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Conversations</h2>
            <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-lg" onClick={() => { const newConv: Conversation = { id: generateId(), customerName: 'New Chat', preview: 'Start a new conversation...', channel: 'chat', sentiment: 'neutral', timestamp: 'Just now', unread: false, messages: [] }; setConversations(prev => [newConv, ...prev]); setActiveConvId(newConv.id) }}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search conversations..." className="pl-9 h-9 bg-white/60 border-border/50 rounded-xl text-sm" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
          <Tabs value={channelFilter} onValueChange={setChannelFilter}>
            <TabsList className="w-full h-8 bg-secondary/50 rounded-lg p-0.5">
              <TabsTrigger value="all" className="text-xs rounded-md flex-1 h-7 data-[state=active]:bg-white data-[state=active]:shadow-sm">All</TabsTrigger>
              <TabsTrigger value="chat" className="text-xs rounded-md flex-1 h-7 data-[state=active]:bg-white data-[state=active]:shadow-sm">Chat</TabsTrigger>
              <TabsTrigger value="email" className="text-xs rounded-md flex-1 h-7 data-[state=active]:bg-white data-[state=active]:shadow-sm">Email</TabsTrigger>
              <TabsTrigger value="social" className="text-xs rounded-md flex-1 h-7 data-[state=active]:bg-white data-[state=active]:shadow-sm">Social</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {filteredConversations.length === 0 && (
              <div className="text-center py-12 px-4">
                <MessageSquare className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No conversations yet</p>
                <p className="text-xs text-muted-foreground/70 mt-1">Start a new conversation to begin</p>
              </div>
            )}
            {filteredConversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setActiveConvId(conv.id)}
                className={`w-full text-left p-3 rounded-xl transition-all duration-200 ${activeConvId === conv.id ? 'bg-primary/10 border border-primary/20 shadow-sm' : 'hover:bg-white/60 border border-transparent'}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-xs font-semibold text-primary">{conv.customerName.split(' ').map(n => n[0]).join('')}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-sm font-medium truncate">{conv.customerName}</span>
                      <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{conv.timestamp}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mb-1.5">{conv.preview}</p>
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border ${getChannelBadgeStyle(conv.channel)}`}>
                        {getChannelIcon(conv.channel)}
                        {conv.channel}
                      </span>
                      <span className={`w-2 h-2 rounded-full ${getSentimentColor(conv.sentiment)}`} />
                      {conv.unread && <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Chat Panel */}
      <div className="flex-1 flex flex-col bg-white/20">
        {activeConversation ? (
          <>
            {/* Chat Header */}
            <div className="px-6 py-4 border-b border-border/50 bg-white/50 backdrop-blur-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary">{activeConversation.customerName.split(' ').map(n => n[0]).join('')}</span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{activeConversation.customerName}</h3>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border ${getChannelBadgeStyle(activeConversation.channel)}`}>
                      {getChannelIcon(activeConversation.channel)}
                      {activeConversation.channel}
                    </span>
                    <span className={`w-2 h-2 rounded-full ${getSentimentColor(activeConversation.sentiment)}`} />
                    <span className="text-[10px] text-muted-foreground capitalize">{activeConversation.sentiment}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {sending && (
                  <Badge variant="outline" className="text-[10px] bg-primary/5 border-primary/20 text-primary animate-pulse">
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Processing
                  </Badge>
                )}
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 px-6 py-4" ref={scrollRef}>
              <div className="space-y-4 max-w-3xl mx-auto">
                {Array.isArray(activeConversation?.messages) && activeConversation.messages.length === 0 && (
                  <div className="text-center py-16">
                    <Bot className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">Send a message to start the conversation</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">The AI coordinator will route your query to the appropriate specialist agent</p>
                  </div>
                )}
                {Array.isArray(activeConversation?.messages) && activeConversation.messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] ${msg.role === 'user' ? '' : ''}`}>
                      <div className="flex items-center gap-2 mb-1">
                        {msg.role === 'assistant' && <Bot className="h-4 w-4 text-primary" />}
                        <span className="text-[10px] text-muted-foreground font-medium">{msg.role === 'user' ? 'Customer' : 'AI Agent'}</span>
                        <span className="text-[10px] text-muted-foreground/60">{msg.timestamp}</span>
                        {msg.role === 'user' && <User className="h-4 w-4 text-muted-foreground" />}
                      </div>
                      <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user' ? 'bg-primary text-white rounded-br-md' : 'glass-panel rounded-bl-md shadow-sm'}`}>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                      {msg.role === 'assistant' && (msg.escalationNeeded || (Array.isArray(msg.actionsTaken) && msg.actionsTaken.length > 0) || (Array.isArray(msg.suggestedFollowups) && msg.suggestedFollowups.length > 0)) && (
                        <div className="mt-2 space-y-2">
                          {msg.escalationNeeded && (
                            <Badge variant="outline" className="text-[10px] bg-amber-50 border-amber-200 text-amber-700">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Escalation: {msg.escalationPriority ?? 'unknown'}
                            </Badge>
                          )}
                          {msg.knowledgeFound && (
                            <Badge variant="outline" className="text-[10px] bg-green-50 border-green-200 text-green-700 ml-1">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              KB Match
                            </Badge>
                          )}
                          {Array.isArray(msg.actionsTaken) && msg.actionsTaken.length > 0 && (
                            <div className="pl-2 border-l-2 border-primary/20">
                              <p className="text-[10px] text-muted-foreground font-medium mb-1">Actions Taken:</p>
                              {msg.actionsTaken.map((action, idx) => (
                                <p key={idx} className="text-[10px] text-muted-foreground flex items-center gap-1">
                                  <CheckCircle className="h-2.5 w-2.5 text-green-500 shrink-0" /> {action}
                                </p>
                              ))}
                            </div>
                          )}
                          {Array.isArray(msg.suggestedFollowups) && msg.suggestedFollowups.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {msg.suggestedFollowups.map((followup, idx) => (
                                <button key={idx} onClick={() => setChatInput(followup)} className="text-[10px] px-2 py-1 rounded-lg bg-primary/5 text-primary border border-primary/10 hover:bg-primary/10 transition-colors">
                                  {followup}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex justify-start">
                    <div className="glass-panel rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 text-primary animate-spin" />
                        <span className="text-sm text-muted-foreground">AI Agent is thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Chat Input */}
            <div className="px-6 py-4 border-t border-border/50 bg-white/50 backdrop-blur-sm">
              <div className="max-w-3xl mx-auto flex items-end gap-3">
                <Textarea
                  placeholder="Type your message..."
                  className="min-h-[44px] max-h-[120px] resize-none bg-white/60 border-border/50 rounded-xl text-sm"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage() } }}
                  rows={1}
                />
                <Button size="sm" className="h-[44px] px-4 rounded-xl shadow-md shadow-primary/25" onClick={handleSendMessage} disabled={sending || !chatInput.trim()}>
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center px-8">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="h-8 w-8 text-primary/50" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Select a Conversation</h3>
              <p className="text-sm text-muted-foreground max-w-sm">Choose a conversation from the list to view messages, or start a new one to interact with the AI coordinator agent.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---- Knowledge Management Screen ----
function KnowledgeScreen({ sampleMode, activeAgentId, setActiveAgentId }: { sampleMode: boolean; activeAgentId: string | null; setActiveAgentId: (id: string | null) => void }) {
  const { documents, loading, error, fetchDocuments, uploadDocument, removeDocuments } = useRAGKnowledgeBase()
  const [dragActive, setDragActive] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced'>('idle')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchDocuments(RAG_ID)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const files = e.dataTransfer.files
    if (files.length > 0) {
      setUploadStatus('Uploading...')
      setActiveAgentId(KNOWLEDGE_AGENT_ID)
      try {
        await uploadDocument(RAG_ID, files[0])
        setUploadStatus('Upload complete')
        setTimeout(() => setUploadStatus(null), 3000)
      } catch {
        setUploadStatus('Upload failed')
      } finally {
        setActiveAgentId(null)
      }
    }
  }, [uploadDocument, setActiveAgentId])

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      setUploadStatus('Uploading...')
      setActiveAgentId(KNOWLEDGE_AGENT_ID)
      try {
        await uploadDocument(RAG_ID, files[0])
        setUploadStatus('Upload complete')
        setTimeout(() => setUploadStatus(null), 3000)
      } catch {
        setUploadStatus('Upload failed')
      } finally {
        setActiveAgentId(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    }
  }, [uploadDocument, setActiveAgentId])

  const handleDelete = useCallback(async (fileName: string) => {
    setActiveAgentId(KNOWLEDGE_AGENT_ID)
    try {
      await removeDocuments(RAG_ID, [fileName])
    } finally {
      setActiveAgentId(null)
    }
  }, [removeDocuments, setActiveAgentId])

  const handleResync = useCallback(async () => {
    setSyncStatus('syncing')
    setActiveAgentId(KNOWLEDGE_AGENT_ID)
    try {
      await fetchDocuments(RAG_ID)
      setSyncStatus('synced')
      setTimeout(() => setSyncStatus('idle'), 3000)
    } finally {
      setActiveAgentId(null)
    }
  }, [fetchDocuments, setActiveAgentId])

  const docList = Array.isArray(documents) ? documents : []

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'pdf': return <FileText className="h-5 w-5 text-red-500" />
      case 'docx': return <FileText className="h-5 w-5 text-blue-500" />
      case 'txt': return <FileText className="h-5 w-5 text-gray-500" />
      default: return <FileText className="h-5 w-5 text-muted-foreground" />
    }
  }

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'active': return <Badge variant="outline" className="text-[10px] bg-green-50 border-green-200 text-green-700">Active</Badge>
      case 'processing': return <Badge variant="outline" className="text-[10px] bg-amber-50 border-amber-200 text-amber-700">Processing</Badge>
      case 'failed': return <Badge variant="outline" className="text-[10px] bg-red-50 border-red-200 text-red-700">Failed</Badge>
      default: return <Badge variant="outline" className="text-[10px]">Unknown</Badge>
    }
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Document List */}
      <div className="w-[380px] border-r border-border/50 flex flex-col bg-white/40 backdrop-blur-sm shrink-0">
        <div className="p-4 border-b border-border/50">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold tracking-tight">Knowledge Sources</h2>
            <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs gap-1.5" onClick={handleResync} disabled={syncStatus === 'syncing'}>
              <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              {syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'synced' ? 'Synced' : 'Re-sync'}
            </Button>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Database className="h-3.5 w-3.5" />
            <span>{docList.length} document{docList.length !== 1 ? 's' : ''} in knowledge base</span>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-2">
            {loading && docList.length === 0 && (
              <div className="text-center py-12">
                <Loader2 className="h-8 w-8 mx-auto text-primary animate-spin mb-3" />
                <p className="text-sm text-muted-foreground">Loading documents...</p>
              </div>
            )}
            {!loading && docList.length === 0 && (
              <div className="text-center py-12 px-4">
                <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No documents uploaded</p>
                <p className="text-xs text-muted-foreground/70 mt-1">Upload PDF, DOCX, or TXT files to build your knowledge base</p>
              </div>
            )}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 text-red-700 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {docList.map((doc, idx) => (
              <div key={doc?.id ?? idx} className="glass-panel rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  {getFileIcon(doc?.fileType ?? '')}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc?.fileName ?? 'Unknown'}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {getStatusBadge(doc?.status)}
                      <span className="text-[10px] text-muted-foreground">{doc?.fileType?.toUpperCase()}</span>
                      {doc?.fileSize && <span className="text-[10px] text-muted-foreground">{(doc.fileSize / 1024).toFixed(1)} KB</span>}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50" onClick={() => handleDelete(doc?.fileName ?? '')}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Upload & Management Area */}
      <div className="flex-1 flex flex-col p-6 overflow-auto">
        <div className="max-w-2xl mx-auto w-full space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight mb-1">Content Management</h2>
            <p className="text-sm text-muted-foreground">Upload and manage documents for the AI knowledge base. Supported formats: PDF, DOCX, TXT.</p>
          </div>

          {/* Upload Zone */}
          <div
            className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200 ${dragActive ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border/60 hover:border-primary/40 hover:bg-white/40'}`}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
          >
            <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleFileSelect} />
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Upload className="h-8 w-8 text-primary/50" />
            </div>
            <h3 className="text-base font-semibold mb-1">Drop files here to upload</h3>
            <p className="text-sm text-muted-foreground mb-4">or click to browse your files</p>
            <Button variant="outline" className="rounded-xl" onClick={() => fileInputRef.current?.click()} disabled={loading}>
              <Plus className="h-4 w-4 mr-2" />
              Select Files
            </Button>
            {uploadStatus && (
              <div className="mt-4">
                <Badge variant="outline" className={`text-xs ${uploadStatus === 'Upload complete' ? 'bg-green-50 border-green-200 text-green-700' : uploadStatus === 'Upload failed' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-blue-50 border-blue-200 text-blue-700'}`}>
                  {uploadStatus === 'Uploading...' && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                  {uploadStatus === 'Upload complete' && <CheckCircle className="h-3 w-3 mr-1" />}
                  {uploadStatus === 'Upload failed' && <AlertCircle className="h-3 w-3 mr-1" />}
                  {uploadStatus}
                </Badge>
              </div>
            )}
          </div>

          {/* Info Cards */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="glass-panel shadow-sm border-0">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Brain className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">AI Training</p>
                    <p className="text-xs text-muted-foreground">Documents are automatically processed and indexed for AI retrieval</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="glass-panel shadow-sm border-0">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                    <Shield className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Secure Storage</p>
                    <p className="text-xs text-muted-foreground">All documents are encrypted and securely stored in the knowledge base</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---- Analytics Screen ----
function AnalyticsScreen({ sampleMode }: { sampleMode: boolean }) {
  const kpis = [
    { label: 'Avg Response Time', value: sampleMode ? '2.4s' : '--', change: sampleMode ? -12 : 0, icon: <Clock className="h-5 w-5 text-primary" />, bg: 'bg-primary/10' },
    { label: 'Resolution Rate', value: sampleMode ? '94.2%' : '--', change: sampleMode ? 3.1 : 0, icon: <CheckCircle className="h-5 w-5 text-green-600" />, bg: 'bg-green-100' },
    { label: 'Customer Satisfaction', value: sampleMode ? '4.6/5' : '--', change: sampleMode ? 5.2 : 0, icon: <Star className="h-5 w-5 text-amber-500" />, bg: 'bg-amber-100' },
    { label: 'Escalation Rate', value: sampleMode ? '12.3%' : '--', change: sampleMode ? -8.4 : 0, icon: <AlertTriangle className="h-5 w-5 text-red-500" />, bg: 'bg-red-100' },
  ]

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight mb-1">Analytics Overview</h2>
          <p className="text-sm text-muted-foreground">Monitor key performance metrics across all service channels.</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-4 gap-4">
          {kpis.map((kpi, idx) => (
            <Card key={idx} className="glass-panel shadow-sm border-0">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${kpi.bg}`}>
                    {kpi.icon}
                  </div>
                  {sampleMode && kpi.change !== 0 && (
                    <div className={`flex items-center gap-0.5 text-xs font-medium ${kpi.change > 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {kpi.change > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                      {Math.abs(kpi.change)}%
                    </div>
                  )}
                </div>
                <p className="text-2xl font-bold tracking-tight">{kpi.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{kpi.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Channel Breakdown */}
          <Card className="glass-panel shadow-sm border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Channel Breakdown</CardTitle>
              <CardDescription className="text-xs">Tickets by support channel</CardDescription>
            </CardHeader>
            <CardContent className="pb-4">
              {sampleMode ? (
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ANALYTICS_CHANNEL_DATA} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 35%, 90%)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <RechartsTooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(220, 35%, 90%)', fontSize: '12px' }} />
                      <Bar dataKey="tickets" fill="hsl(230, 85%, 55%)" radius={[6, 6, 0, 0]} name="Total" />
                      <Bar dataKey="resolved" fill="hsl(142, 71%, 45%)" radius={[6, 6, 0, 0]} name="Resolved" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[240px] flex items-center justify-center">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground">Enable sample data to view chart</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Topic Distribution */}
          <Card className="glass-panel shadow-sm border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Topic Distribution</CardTitle>
              <CardDescription className="text-xs">Most common support topics</CardDescription>
            </CardHeader>
            <CardContent className="pb-4">
              {sampleMode ? (
                <div className="h-[240px] flex items-center">
                  <div className="w-1/2">
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie data={TOPIC_DATA} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                          {TOPIC_DATA.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(220, 35%, 90%)', fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-1/2 space-y-2 pl-2">
                    {TOPIC_DATA.map((topic, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: topic.color }} />
                        <span className="text-xs text-muted-foreground flex-1">{topic.name}</span>
                        <span className="text-xs font-medium">{topic.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-[240px] flex items-center justify-center">
                  <div className="text-center">
                    <Activity className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground">Enable sample data to view chart</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Satisfaction Trend */}
        <Card className="glass-panel shadow-sm border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Weekly Satisfaction Trend</CardTitle>
            <CardDescription className="text-xs">Customer satisfaction and ticket volume over the past week</CardDescription>
          </CardHeader>
          <CardContent className="pb-4">
            {sampleMode ? (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ANALYTICS_TREND_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 35%, 90%)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} domain={[80, 100]} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <RechartsTooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(220, 35%, 90%)', fontSize: '12px' }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                    <Line yAxisId="left" type="monotone" dataKey="satisfaction" stroke="hsl(230, 85%, 55%)" strokeWidth={2} dot={{ r: 4 }} name="Satisfaction %" />
                    <Line yAxisId="right" type="monotone" dataKey="volume" stroke="hsl(142, 71%, 45%)" strokeWidth={2} dot={{ r: 4 }} name="Ticket Volume" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center">
                <div className="text-center">
                  <Activity className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">Enable sample data to view trend</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Agent Performance Table */}
        <Card className="glass-panel shadow-sm border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Agent Performance Comparison</CardTitle>
            <CardDescription className="text-xs">AI vs Human agent metrics</CardDescription>
          </CardHeader>
          <CardContent>
            {sampleMode ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50">
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground">Agent</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground">Resolved</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground">Avg Response</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground">Satisfaction</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground">Escalation Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AGENT_PERFORMANCE.map((agent, idx) => (
                      <tr key={idx} className="border-b border-border/30 last:border-0">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {idx === 0 ? <Bot className="h-4 w-4 text-primary" /> : <User className="h-4 w-4 text-muted-foreground" />}
                            <span className="font-medium text-sm">{agent.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm">{agent.resolved}</td>
                        <td className="py-3 px-4 text-sm">{agent.avgResponse}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Progress value={agent.satisfaction} className="h-1.5 w-16" />
                            <span className="text-sm">{agent.satisfaction}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm">{agent.escalationRate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center">
                <Users className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-xs text-muted-foreground">Enable sample data to view performance metrics</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---- Agent Status Card ----
function AgentStatusCard({ activeAgentId }: { activeAgentId: string | null }) {
  const [expanded, setExpanded] = useState(false)

  const agents = [
    { id: COORDINATOR_AGENT_ID, name: 'Coordinator', purpose: 'Orchestrates service flow', icon: <Zap className="h-3.5 w-3.5" /> },
    { id: KNOWLEDGE_AGENT_ID, name: 'Knowledge', purpose: 'KB search & retrieval', icon: <Brain className="h-3.5 w-3.5" /> },
    { id: RESPONSE_AGENT_ID, name: 'Response', purpose: 'Channel-appropriate replies', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: ESCALATION_AGENT_ID, name: 'Escalation', purpose: 'Evaluates handoff need', icon: <Shield className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="absolute bottom-4 right-4 z-50">
      <div className="glass-panel rounded-2xl shadow-lg overflow-hidden" style={{ width: expanded ? '280px' : 'auto' }}>
        <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/40 transition-colors">
          <div className={`w-2 h-2 rounded-full shrink-0 ${activeAgentId ? 'bg-green-400 animate-pulse' : 'bg-gray-300'}`} />
          <span className="text-[11px] font-medium">AI Agents</span>
          {activeAgentId && <Loader2 className="h-3 w-3 text-primary animate-spin ml-auto" />}
          {!activeAgentId && (expanded ? <ChevronDown className="h-3 w-3 text-muted-foreground ml-auto" /> : <ChevronRight className="h-3 w-3 text-muted-foreground ml-auto" />)}
        </button>
        {expanded && (
          <div className="px-3 pb-3 space-y-1.5">
            <Separator className="mb-2" />
            {agents.map((agent) => (
              <div key={agent.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${activeAgentId === agent.id ? 'bg-primary/10' : ''}`}>
                <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${activeAgentId === agent.id ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}>
                  {agent.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium leading-tight">{agent.name}</p>
                  <p className="text-[9px] text-muted-foreground leading-tight truncate">{agent.purpose}</p>
                </div>
                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeAgentId === agent.id ? 'bg-green-400 animate-pulse' : 'bg-gray-200'}`} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ---- Main Home Component ----
export default function Home() {
  const [activeScreen, setActiveScreen] = useState<ScreenView>('conversations')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)

  useEffect(() => {
    if (sampleMode) {
      setConversations(SAMPLE_CONVERSATIONS)
      setActiveConvId(SAMPLE_CONVERSATIONS[0]?.id ?? null)
    } else {
      setConversations([])
      setActiveConvId(null)
    }
  }, [sampleMode])

  return (
    <div className="h-screen w-screen gradient-bg flex overflow-hidden relative" style={{ letterSpacing: '-0.01em', lineHeight: '1.55' }}>
      {/* Sidebar */}
      <SidebarNav activeScreen={activeScreen} onNavigate={setActiveScreen} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="h-14 border-b border-border/50 bg-white/50 backdrop-blur-sm flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold tracking-tight">
              {activeScreen === 'conversations' && 'Customer Conversations'}
              {activeScreen === 'knowledge' && 'Knowledge Management'}
              {activeScreen === 'analytics' && 'Analytics Dashboard'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-medium cursor-pointer">Sample Data</Label>
            <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} className="data-[state=checked]:bg-primary" />
          </div>
        </div>

        {/* Screen Content */}
        <div className="flex-1 flex overflow-hidden relative">
          {activeScreen === 'conversations' && (
            <ConversationsScreen
              sampleMode={sampleMode}
              conversations={conversations}
              setConversations={setConversations}
              activeConvId={activeConvId}
              setActiveConvId={setActiveConvId}
              activeAgentId={activeAgentId}
              setActiveAgentId={setActiveAgentId}
            />
          )}
          {activeScreen === 'knowledge' && (
            <KnowledgeScreen
              sampleMode={sampleMode}
              activeAgentId={activeAgentId}
              setActiveAgentId={setActiveAgentId}
            />
          )}
          {activeScreen === 'analytics' && (
            <AnalyticsScreen sampleMode={sampleMode} />
          )}
        </div>
      </div>

      {/* Agent Status Indicator */}
      <AgentStatusCard activeAgentId={activeAgentId} />
    </div>
  )
}
