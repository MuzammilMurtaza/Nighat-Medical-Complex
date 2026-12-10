# Responsive compatibility

Chromium ran the compiled SPA with independent staff and patient sessions. Both pages were checked for horizontal overflow at 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels. The suite covered patient modal and booking controls, Urdu direction, AI chat, staff operations, and authenticated direct-route refresh. It observed zero uncaught application exceptions in that run.

- [Patient desktop](screenshots/chromium/patient-1440.png)
- [Patient mobile](screenshots/chromium/patient-390.png)
- [Staff desktop](screenshots/chromium/staff-1440.png)
- [Staff mobile](screenshots/chromium/staff-390.png)

WebKit also captured [patient desktop](screenshots/webkit/patient-1440.png), [patient mobile](screenshots/webkit/patient-390.png), [staff desktop](screenshots/webkit/staff-1440.png) and [staff mobile](screenshots/webkit/staff-390.png). The screenshots use synthetic fixtures. Viewport resizing is not physical mobile testing. Playwright WebKit also passed all nine groups and widths on Windows. Firefox started a process but did not establish the Playwright connection during the initial run. The retry with the installed host helper also timed out before assertions. WebKit, even when run, does not establish actual Safari compatibility. Screen-reader walkthroughs and physical touch testing remain outstanding.
