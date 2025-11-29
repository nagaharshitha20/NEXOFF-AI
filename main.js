const { app, BrowserWindow, ipcMain, systemPreferences } = require('electron');
const path = require('path');
const { createUser, authenticateUser } = require('./auth');
const { spawn } = require('child_process');
const { ipcRenderer } = require('electron');

let mainWindow;
let currentSpeechProcess = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        },
        show: false
    });

    mainWindow.loadFile('title.html');

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Add zoom keyboard shortcuts
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.control && input.key === '=') {
            mainWindow.webContents.setZoomLevel(mainWindow.webContents.getZoomLevel() + 0.5);
            event.preventDefault();
        }
        if (input.control && input.key === '-') {
            mainWindow.webContents.setZoomLevel(mainWindow.webContents.getZoomLevel() - 0.5);
            event.preventDefault();
        }
        if (input.control && input.key === '0') {
            mainWindow.webContents.setZoomLevel(0);
            event.preventDefault();
        }
    });
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Handle login attempts
ipcMain.on('login-attempt', (event, { username, password }) => {
    const result = authenticateUser(username, password);
    if (result.success) {
        mainWindow.loadFile('index.html');
    }
    event.reply('auth-response', result);
});

// Handle signup attempts
ipcMain.on('signup-attempt', (event, { username, email, password }) => {
    const result = createUser(username, email, password);
    if (result.success) {
        const loginResult = authenticateUser(username, password);
        if (loginResult.success) {
            mainWindow.loadFile('index.html');
        }
    }
    event.reply('auth-response', result);
});

// Handle chat messages using local Python process
ipcMain.on('chat-message', (event, message) => {
    const pythonProcess = spawn('python', ['llm_model.py', message]);
    
    let response = '';
    
    pythonProcess.stdout.on('data', (data) => {
        response += data.toString();
    });
    
    pythonProcess.stderr.on('data', (data) => {
        console.error(`Error: ${data}`);
    });
    
    pythonProcess.on('close', (code) => {
        event.reply('chat-response', response.trim());
    });
}); 

// Handle switching to online model
ipcMain.on('load-online-model', () => {
    mainWindow.loadFile('templates/online.html');
});

// Handle switching to offline model
ipcMain.on('load-offline-model', () => {
    mainWindow.loadFile('index.html');
});

// Call gro.py for online model
ipcMain.on('online-message', (event, message) => {
    console.log('Received message:', message);
    const pythonProcess = spawn('python', ['gro.py', message]);

    let response = '';

    pythonProcess.stdout.on('data', (data) => {
        response += data.toString();
        console.log('Received data from Python:', data.toString());
    });

    pythonProcess.stderr.on('data', (data) => {
        console.error(`Groq Error: ${data}`);
    });

    pythonProcess.on('close', () => {
        console.log('Sending response:', response.trim());
        event.reply('online-response', response.trim());
    });
});

// Handle voice input
ipcMain.on('start-voice-input', (event) => {
    const pythonProcess = spawn('python', ['voice_handler.py']);
    
    let response = '';
    let error = '';
    
    pythonProcess.stdout.on('data', (data) => {
        const output = data.toString().trim();
        console.log('Voice handler output:', output);
        
        // Look for the final recognized text
        if (output.includes('Final recognized text:')) {
            response = output.split('Final recognized text:')[1].trim();
        } else if (output.includes('You said:')) {
            response = output.split('You said:')[1].trim();
        } else if (output.includes('Auto-stopped recording. Final text:')) {
            response = output.split('Auto-stopped recording. Final text:')[1].trim();
        }
    });
    
    pythonProcess.stderr.on('data', (data) => {
        error += data.toString();
        console.error(`Voice handler error: ${data}`);
    });
    
    pythonProcess.on('close', (code) => {
        if (code !== 0) {
            console.error(`Voice handler process exited with code ${code}`);
            console.error('Error output:', error);
            event.reply('voice-input-error', 'Failed to process voice input. Please try again.');
        } else if (response) {
            event.reply('voice-input', response);
        } else if (error) {
            event.reply('voice-input-error', error);
        } else {
            event.reply('voice-input-error', 'No speech detected. Please try again.');
        }
    });
});

// Handle text-to-speech
ipcMain.on('speak-text', (event, text) => {
    console.log('Starting speech process...');
    
    // Kill any existing speech process
    if (currentSpeechProcess) {
        console.log('Killing existing speech process...');
        try {
            currentSpeechProcess.kill('SIGTERM');
            currentSpeechProcess = null;
        } catch (error) {
            console.error('Error killing existing process:', error);
        }
    }

    // Create a temporary Python script for text-to-speech
    const tempScript = `
import sys
import signal
from voice_handler import VoiceHandler

def signal_handler(signum, frame):
    print("Received signal to stop", file=sys.stderr)
    sys.exit(0)

signal.signal(signal.SIGTERM, signal_handler)
handler = VoiceHandler()
handler.speak('''${text.replace(/'/g, "\\'")}''')
    `;
    
    try {
        currentSpeechProcess = spawn('python', ['-c', tempScript]);
        
        currentSpeechProcess.stderr.on('data', (data) => {
            console.error(`Speech process error: ${data}`);
        });

        currentSpeechProcess.stdout.on('data', (data) => {
            console.log(`Speech process output: ${data}`);
        });

        currentSpeechProcess.on('close', (code) => {
            console.log(`Speech process closed with code ${code}`);
            currentSpeechProcess = null;
            event.reply('speech-complete');
        });

        currentSpeechProcess.on('error', (error) => {
            console.error('Speech process error:', error);
            currentSpeechProcess = null;
            event.reply('speech-complete');
        });
    } catch (error) {
        console.error('Error starting speech process:', error);
        currentSpeechProcess = null;
        event.reply('speech-complete');
    }
});

// Handle stop speech
ipcMain.on('stop-speech', () => {
    console.log('Received stop speech command');
    if (currentSpeechProcess) {
        try {
            console.log('Attempting to kill speech process...');
            currentSpeechProcess.kill('SIGTERM');
            currentSpeechProcess = null;
            console.log('Speech process killed successfully');
        } catch (error) {
            console.error('Error killing speech process:', error);
        }
    } else {
        console.log('No active speech process to kill');
    }
});

// Handle microphone access requests
ipcMain.handle('request-mic-access', async () => {
    try {
        if (process.platform === 'darwin') {
            // macOS requires explicit permission
            return await systemPreferences.askForMediaAccess('microphone');
        } else {
            // For Windows and Linux, we'll assume permission is granted
            // as it's handled by the system's permission dialog
            return true;
        }
    } catch (error) {
        console.error('Error requesting microphone access:', error);
        return false;
    }
});