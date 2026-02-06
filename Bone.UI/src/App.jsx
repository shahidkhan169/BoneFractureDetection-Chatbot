// ChatInterface.jsx
import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';

const App = () => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [typingMessage, setTypingMessage] = useState(null); // For typewriter effect
  const [typingIndex, setTypingIndex] = useState(0);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingIntervalRef = useRef(null);
  
  // Configure axios instance
  const API_BASE_URL = 'http://localhost:8000';
  const API_ENDPOINT = `${API_BASE_URL}/chat`;

  const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000, // 30 seconds timeout
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor - add auth token if needed
  axiosInstance.interceptors.request.use(
    (config) => {
      // Add auth token if available
      // const token = localStorage.getItem('token');
      // if (token) {
      //   config.headers.Authorization = `Bearer ${token}`;
      // }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Response interceptor - handle errors globally
  axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
      console.error('API Error:', error);
      return Promise.reject(error);
    }
  );

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingMessage]);

  // Typewriter effect
  useEffect(() => {
    if (typingMessage && typingIndex < typingMessage.content.length) {
      typingIntervalRef.current = setInterval(() => {
        setTypingIndex(prev => {
          const nextIndex = prev + 1;
          // Add pause at punctuation marks for more natural typing
          const currentChar = typingMessage.content.charAt(nextIndex - 1);
          if (['.', '!', '?', '\n'].includes(currentChar)) {
            clearInterval(typingIntervalRef.current);
            setTimeout(() => {
              setTypingIndex(nextIndex);
            }, 300); // Longer pause at sentence end
            return prev;
          }
          return nextIndex;
        });
      }, 15); // Typing speed: ~66 characters per second
    } else if (typingMessage) {
      // Typing complete
      clearInterval(typingIntervalRef.current);
      // Add the fully typed message to messages array
      setMessages(prev => [...prev, { ...typingMessage, content: typingMessage.content }]);
      setTypingMessage(null);
      setTypingIndex(0);
    }

    return () => clearInterval(typingIntervalRef.current);
  }, [typingMessage, typingIndex]);

  // Handle text submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || isLoading) return;
    
    const userMessage = inputMessage.trim();
    setInputMessage('');
    
    // Add user message immediately
    const userMsg = {
      id: Date.now(), 
      role: 'user', 
      content: userMessage 
    };
    setMessages(prev => [...prev, userMsg]);
    
    setIsLoading(true);
    
    try {
      const response = await axiosInstance.post('/chat', { 
        message: userMessage 
      });
      
      const data = response.data;
      
      // Start typewriter effect instead of adding directly
      setTypingMessage({
        id: Date.now() + 1, 
        role: 'assistant', 
        content: data.bot,
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
        isTyping: true
      });
    } catch (error) {
      console.error('Error:', error);
      
      let errorMessage = "I'm sorry, I encountered an error processing your request. Please try again later.";
      
      if (error.response) {
        // Server responded with error status
        switch (error.response.status) {
          case 400:
            errorMessage = "Invalid request. Please check your input.";
            break;
          case 401:
            errorMessage = "Authentication required. Please log in.";
            break;
          case 429:
            errorMessage = "Too many requests. Please wait a moment before trying again.";
            break;
          case 500:
            errorMessage = "Server error. Our team has been notified.";
            break;
          default:
            errorMessage = error.response.data?.message || errorMessage;
        }
      } else if (error.request) {
        // Request was made but no response received
        errorMessage = "Unable to connect to the server. Please check your internet connection.";
      }
      
      // Add error message directly (no typing effect)
      setMessages(prev => [...prev, { 
        id: Date.now() + 1, 
        role: 'assistant', 
        content: errorMessage
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion) => {
    setInputMessage(suggestion);
    // Auto-submit after brief delay to show visual feedback
    setTimeout(() => {
      handleSubmit({ preventDefault: () => {} });
    }, 300);
  };

  // Handle image upload
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file only');
      return;
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Image size should be less than 5MB');
      return;
    }
    
    setIsUploading(true);
    
    try {
      // Convert image to base64 for preview
      const base64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
      
      // Add image message to chat
      const imageMsg = {
        id: Date.now(), 
        role: 'user', 
        content: `[Image uploaded: ${file.name}]`,
        image: base64
      };
      setMessages(prev => [...prev, imageMsg]);
      
      // Create FormData for image upload
      const formData = new FormData();
      formData.append('file', file);
      formData.append('message', `I've uploaded an image of my finger. Please analyze the injury shown in this image: ${file.name}`);
      
      // Send to backend (assuming backend supports multipart/form-data)
      // If not, send text description only
      setIsLoading(true);
      
      try {
        // Try multipart upload first
        const uploadResponse = await axiosInstance.post('/chat/image', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        
        const data = uploadResponse.data;
        
        // Start typewriter effect for image response
        setTypingMessage({
          id: Date.now() + 1, 
          role: 'assistant', 
          content: data.bot,
          suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
          isTyping: true
        });
      } catch (uploadError) {
        // Fallback to text-only if image upload not supported
        console.warn('Image upload not supported, falling back to text description');
        
        const textResponse = await axiosInstance.post('/chat', { 
          message: `I've uploaded an image of my finger showing an injury. The filename is ${file.name}. Please provide guidance based on my description.` 
        });
        
        const data = textResponse.data;
        
        // Start typewriter effect for fallback response
        setTypingMessage({
          id: Date.now() + 1, 
          role: 'assistant', 
          content: data.bot,
          suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
          isTyping: true
        });
      }
    } catch (error) {
      console.error('Upload error:', error);
      
      let errorMsg = "I'm having trouble processing your image. Please describe your injury in text instead.";
      
      if (error.code === 'ERR_NETWORK') {
        errorMsg = "Network error. Please check your connection and try again.";
      }
      
      // Add error message directly
      setMessages(prev => [...prev, { 
        id: Date.now() + 1, 
        role: 'assistant', 
        content: errorMsg
      }]);
    } finally {
      setIsUploading(false);
      setIsLoading(false);
      // Reset file input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Trigger file upload dialog
  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  // Handle paste event (for images)
  const handlePaste = async (e) => {
    const clipboardData = e.clipboardData;
    const items = clipboardData.items;
    
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const blob = items[i].getAsFile();
        
        if (blob) {
          const file = new File([blob], `pasted-image-${Date.now()}.png`, { type: blob.type });
          const event = { target: { files: [file] } };
          await handleImageUpload(event);
        }
      }
    }
  };

  // Stop typing effect
  const stopTyping = () => {
    clearInterval(typingIntervalRef.current);
    if (typingMessage) {
      // Add the complete message immediately
      setMessages(prev => [...prev, { ...typingMessage, content: typingMessage.content }]);
      setTypingMessage(null);
      setTypingIndex(0);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800 py-4">
        <div className="max-w-3xl mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold text-xl">
              M
            </div>
            <h1 className="text-xl font-bold">Medical Assistant</h1>
          </div>
          <div className="text-sm text-gray-400">Secure & Confidential</div>
        </div>
      </header>

      {/* Chat Container */}
      <div className="flex-1 overflow-y-auto max-w-3xl mx-auto w-full px-4 py-6 space-y-6">
        {/* Welcome message */}
        {messages.length === 0 && !typingMessage && (
          <div className="text-center py-12 text-gray-400">
            <div className="w-16 h-16 rounded-full bg-blue-600/20 flex items-center justify-center mx-auto mb-4">
              <span className="text-blue-400 text-2xl">💡</span>
            </div>
            <h2 className="text-2xl font-bold mb-2">How can I help with your injury today?</h2>
            <p className="max-w-md mx-auto">
              Describe your symptoms or upload an image of the affected area for personalized guidance
            </p>
          </div>
        )}

        {/* Messages */}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'} max-w-[85%]`}>
              {/* Avatar */}
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                message.role === 'user' 
                  ? 'bg-gray-700 ml-2' 
                  : 'bg-blue-600 mr-2'
              }`}>
                <span className="font-medium">
                  {message.role === 'user' ? 'U' : 'M'}
                </span>
              </div>
              
              {/* Message bubble */}
              <div className="flex flex-col max-w-full">
                {message.image && (
                  <div className="mb-2 max-w-xs rounded-lg overflow-hidden">
                    <img 
                      src={message.image} 
                      alt="Uploaded injury" 
                      className="w-full h-auto rounded-lg border border-gray-700"
                    />
                  </div>
                )}
                <div className={`rounded-2xl px-4 py-3 break-words ${
                  message.role === 'user'
                    ? 'bg-blue-600 rounded-tr-none'
                    : 'bg-gray-800 rounded-tl-none'
                }`}>
                  {message.content}
                </div>
                
                {/* Suggestions - only show for assistant messages with suggestions */}
                {message.role === 'assistant' && message.suggestions?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {message.suggestions.slice(0, 3).map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="mt-1 px-3 py-1.5 bg-gray-800/50 hover:bg-gray-700/50 rounded-xl text-sm text-left transition-colors border border-gray-700 hover:border-gray-600"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {/* Typing message (in progress) */}
        {typingMessage && (
          <div className="flex justify-start">
            <div className="flex flex-row max-w-[85%]">
              {/* Avatar */}
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 mr-2 flex items-center justify-center">
                <span className="font-medium">M</span>
              </div>
              
              {/* Message bubble with typing content */}
              <div className="flex flex-col max-w-full">
                <div className="bg-gray-800 rounded-2xl px-4 py-3 rounded-tl-none break-words">
                  {typingMessage.content.slice(0, typingIndex)}
                  <span className="inline-block w-1 h-5 bg-blue-400 ml-1 animate-typing-cursor"></span>
                </div>
                
                {/* Skip typing button */}
                <button
                  onClick={stopTyping}
                  className="mt-2 text-xs text-blue-400 hover:text-blue-300 transition-colors self-start"
                >
                  Skip typing
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Loading indicator */}
        {isLoading && !typingMessage && (
          <div className="flex justify-start">
            <div className="flex flex-row items-center bg-gray-800 rounded-2xl px-4 py-3 max-w-[85%]">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-800 py-4 max-w-3xl mx-auto w-full px-4">
        <form onSubmit={handleSubmit} className="flex items-center space-x-3">
          <button
            type="button"
            onClick={triggerFileUpload}
            disabled={isUploading || isLoading || !!typingMessage}
            className={`p-2 rounded-full transition-colors ${
              (isUploading || isLoading || !!typingMessage) 
                ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                : 'hover:bg-gray-800 text-gray-300 hover:text-blue-400'
            }`}
            title="Upload image"
          >
            {isUploading ? (
              <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            )}
          </button>
          
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
            disabled={isUploading || isLoading || !!typingMessage}
          />
          
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onPaste={handlePaste}
            placeholder={typingMessage ? "Waiting for response..." : "Describe your injury or symptoms..."}
            disabled={isLoading || isUploading || !!typingMessage}
            className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          
          <button
            type="submit"
            disabled={isLoading || !inputMessage.trim() || isUploading || !!typingMessage}
            className={`p-3 rounded-xl transition-colors ${
              (isLoading || !inputMessage.trim() || isUploading || !!typingMessage)
                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.055 1.538l7-1.4a1 1 0 00.733-.98l1.4-7a1 1 0 00-1.055-1.217L10.894 2.553z" />
            </svg>
          </button>
        </form>
        <p className="text-xs text-gray-500 mt-2 text-center">
          This AI assistant provides general guidance only. For emergencies, contact emergency services immediately.
        </p>
      </div>
    </div>
  );
};

export default App;