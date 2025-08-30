#!/bin/bash

# Get the directory where the script is located
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Change to the game directory
cd "$DIR"

# Check if Python 3 is installed
if command -v python3 &> /dev/null; then
    echo "Starting local server..."
    echo "Opening game at http://localhost:8000"
    
    # Open the browser after a short delay
    (sleep 2 && open http://localhost:8000) &
    
    # Start Python HTTP server
    python3 -m http.server 8000
elif command -v python &> /dev/null; then
    echo "Starting local server..."
    echo "Opening game at http://localhost:8000"
    
    # Open the browser after a short delay
    (sleep 2 && open http://localhost:8000) &
    
    # Start Python HTTP server (Python 2)
    python -m SimpleHTTPServer 8000
else
    echo "Python is not installed. Opening index.html directly..."
    # Open the HTML file directly in the default browser
    open "$DIR/index.html"
fi