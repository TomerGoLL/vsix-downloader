# VSIX Downloader

A clean, minimal web tool for fetching direct download links to VS Code extension `.vsix` files from the Visual Studio Code Marketplace.

## What It Does

VSIX Downloader lets you quickly find and download VS Code extensions as `.vsix` files without going through the Marketplace interface. Enter an extension ID (like `ms-python.python`), browse available versions, filter by platform, and get direct download links instantly.

Perfect for:
- Installing extensions offline
- Testing specific extension versions
- Archiving extensions
- Automating extension installations

## Features

- 🔍 Search extensions by publisher and extension ID
- 📦 Browse versions with release dates and platform information
- 🎯 Filter by platform (Windows, macOS, Linux, Universal, etc.)
- 📋 Copy URLs individually or in bulk
- ⚡ Fast and lightweight interface

## How to Use

1. Enter an extension ID in the format `publisher.extension` (e.g., `ms-python.python`)
2. Select a target platform or leave as Universal
3. Click **"Fetch versions"** to retrieve available versions
4. Use the **Download** links or **Copy URL** buttons to get direct `.vsix` download links

Alternatively, use **"Build URL (manual)"** to construct a download URL with a known version number.

---

**Note**: This tool uses the public Marketplace API and constructs URLs based on community-documented patterns.
