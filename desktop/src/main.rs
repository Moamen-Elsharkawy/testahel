//! A window of its own around the live app, so an update of the site is an update of this program.
//! The page gets no access to the computer: there is no capability file, so every command is refused.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{window::Color, Manager, WebviewUrl, WebviewWindowBuilder};

const HOME: &str = "https://moamen-elsharkawy.github.io/testahel/";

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
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(HOME.parse()?))
                .title("تستاهل")
                .inner_size(1180.0, 720.0)
                .min_inner_size(380.0, 560.0)
                .center()
                .background_color(Color(255, 197, 46, 255))
                // The app leaves out its own "install me" part when it finds this.
                .initialization_script("window.testahelDesktop = true")
                // Nothing but the app opens in here. The second kind is a backup file on its way to the disk.
                .on_navigation(|url| url.as_str().starts_with(HOME) || url.as_str().starts_with("blob:https://moamen-elsharkawy.github.io/"))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
