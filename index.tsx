/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from '@google/genai';

const App = () => {
  const [selectedImage, setSelectedImage] = useState<{ base64: string, mimeType: string, displayUrl: string } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const loadingIntervalRef = useRef<number | null>(null);

  const loadingMessages = [
    'Warming up the AI...',
    'Analyzing your image...',
    'Choreographing pixels...',
    'This can take a few minutes...',
    'Rendering the animation...',
    'Almost there, adding finishing touches...',
  ];

  useEffect(() => {
    if (loading) {
      let messageIndex = 0;
      setLoadingMessage(loadingMessages[messageIndex]);
      loadingIntervalRef.current = window.setInterval(() => {
        messageIndex = (messageIndex + 1) % loadingMessages.length;
        setLoadingMessage(loadingMessages[messageIndex]);
      }, 3000);
    } else {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
    }
    return () => {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }
    };
  }, [loading]);

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please upload a valid image file (e.g., JPEG, PNG).');
        return;
      }
      setError(null);
      setGeneratedVideoUrl(null);
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        setSelectedImage({
          base64: base64String,
          mimeType: file.type,
          displayUrl: URL.createObjectURL(file),
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!selectedImage || !prompt) {
      setError('Please upload an image and provide a prompt.');
      return;
    }

    setLoading(true);
    setError(null);
    setGeneratedVideoUrl(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let operation = await ai.models.generateVideos({
        model: 'veo-2.0-generate-001',
        prompt: prompt,
        image: {
          imageBytes: selectedImage.base64,
          mimeType: selectedImage.mimeType,
        },
        config: {
          numberOfVideos: 1,
        },
      });

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      
      if (downloadLink) {
        const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        if (!response.ok) {
            throw new Error(`Failed to download video: ${response.statusText}`);
        }
        const videoBlob = await response.blob();
        const videoUrl = URL.createObjectURL(videoBlob);
        setGeneratedVideoUrl(videoUrl);
      } else {
        throw new Error('Video generation failed. No download link was provided.');
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  
  const isButtonDisabled = !selectedImage || !prompt || loading;

  return (
    <div className="container">
      <header>
        <h1>Image to Live Wallpaper</h1>
        <p>Turn any image into a dynamic, animated wallpaper with AI.</p>
      </header>

      <label htmlFor="file-input" className="upload-area" role="button" aria-label="Upload an image">
        <p>
          {selectedImage ? "Image selected!" : <>Drag & drop an image here, or <span>browse files</span></>}
        </p>
        {selectedImage && <img src={selectedImage.displayUrl} alt="Preview" className="image-preview" />}
      </label>
      <input
        id="file-input"
        type="file"
        accept="image/png, image/jpeg"
        onChange={handleImageChange}
        aria-hidden="true"
      />

      <textarea
        className="prompt-input"
        placeholder="Describe the animation, e.g., 'make the clouds move gently across the sky' or 'add a subtle shimmering effect to the water'"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        aria-label="Animation prompt"
      />

      <button className="generate-button" onClick={handleGenerate} disabled={isButtonDisabled}>
        {loading ? 'Generating...' : 'Generate Wallpaper'}
      </button>

      {loading && (
        <div className="loading-container" role="status" aria-live="polite">
          <div className="spinner"></div>
          <p className="loading-message">{loadingMessage}</p>
        </div>
      )}

      {error && (
        <div className="error-container" role="alert">
          <p>{error}</p>
        </div>
      )}

      {generatedVideoUrl && (
        <div className="video-container">
          <h2>Your Live Wallpaper is Ready!</h2>
          <video src={generatedVideoUrl} controls autoPlay loop muted playsInline aria-label="Generated live wallpaper"></video>
        </div>
      )}
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);
