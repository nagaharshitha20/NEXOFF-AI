# Offline AI Assistant

An offline AI assistant powered by TinyLlama 1.1B, built with Electron.js. This application provides a fully offline AI experience with both text and voice capabilities.

## Features

- 🤖 Fully offline AI assistant using TinyLlama 1.1B
- 💬 Text-based chat interface
- 🎤 Voice input and output
- 🔒 Complete privacy - all processing happens locally
- 🌐 Multi-language support
- 🖥️ Cross-platform desktop application

## System Requirements

- Node.js 16.x or higher
- 8GB RAM minimum (16GB recommended)
- 2GB free disk space for model storage

## Installation

1. Clone this repository:
```bash
git clone [repository-url]
cd offline-ai-assistant
```

2. Install dependencies:
```bash
npm install
```

3. Start the application:
```bash
npm start
```

## Development

To run the application in development mode with DevTools:
```bash
npm run dev
```

## Building

To build the application for your platform:
```bash
npm run build
```

## Project Structure

- `main.js` - Main Electron process
- `renderer.js` - UI and interaction logic
- `ai-model.js` - TinyLlama model integration
- `index.html` - Main application window

## Privacy

This application runs completely offline. All data processing happens on your local machine, and no data is sent to external servers.

## License

MIT License

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request. 