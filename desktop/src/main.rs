//! A window of its own around the live app, so an update of the site is an update of this program.
//! The page gets no access to the computer: there is no capability file, so every command is refused.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{window::Color, Manager, WebviewUrl, WebviewWindowBuilder};

const HOME: &str = "https://moamen-elsharkawy.github.io/testahel/";

/// WebView2 has a variable for extra arguments, and check.mjs needs it to look inside. It is ignored once a program
/// brings arguments of its own, which Tauri always does, so here they are put together. The first line is Tauri's.
fn browser_arguments<'a, R: tauri::Runtime, M: Manager<R>>(window: WebviewWindowBuilder<'a, R, M>) -> WebviewWindowBuilder<'a, R, M> {
    match std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") {
        Ok(extra) => window.additional_browser_args(&format!(
            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required {extra}"
        )),
        Err(_) => window,
    }
}

fn main() {
    tauri::Builder::default()
        // A second click on the icon brings back the window that is already open.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .setup(|app| {
            // On a small or enlarged screen the usual size would hang over the edge.
            let small = app.primary_monitor()?.is_some_and(|screen| {
                let room = screen.size().to_logical::<f64>(screen.scale_factor());
                room.width < 1220.0 || room.height < 820.0
            });
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(HOME.parse()?))
                .title("تستاهل")
                .inner_size(1180.0, 720.0)
                .min_inner_size(380.0, 560.0)
                .center()
                .maximized(small)
                .background_color(Color(255, 197, 46, 255))
                // The app leaves out its own "install me" part when it finds this.
                .initialization_script("window.testahelDesktop = true")
                // Nothing but the app opens in here. The second kind is a backup file on its way to the disk.
                .on_navigation(|url| url.as_str().starts_with(HOME) || url.as_str().starts_with("blob:https://moamen-elsharkawy.github.io/"));
            browser_arguments(window).build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
