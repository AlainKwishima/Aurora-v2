import customtkinter as ctk
from weather_engine import WeatherEngine
from weather_visualizer import WeatherVisualizer
import threading
import tkinter.messagebox as messagebox
from PIL import Image
import os
import subprocess

class WeatherApp(ctk.CTk):
    def __init__(self):
        super().__init__()

        self.title("Weather Prediction System")
        self.geometry("1100x700") # Wider for better visualization
        
        # Initialize Engine
        self.engine = WeatherEngine()
        self.viz = WeatherVisualizer(output_dir="app_plots")
        
        self.training_data = None #(df, X_reg, y_reg)

        # UI Layout
        self.setup_ui()

    def setup_ui(self):
        # Sidebar
        self.sidebar = ctk.CTkFrame(self, width=220, corner_radius=0)
        self.sidebar.pack(side="left", fill="y")
        
        self.logo_label = ctk.CTkLabel(self.sidebar, text="WeatherAI", font=ctk.CTkFont(size=24, weight="bold"))
        self.logo_label.pack(pady=30)

        # Live Weather Controls
        self.live_label = ctk.CTkLabel(self.sidebar, text="Live Weather", font=ctk.CTkFont(size=16, weight="bold"))
        self.live_label.pack(pady=(0, 10))

        self.airport_option = ctk.CTkOptionMenu(self.sidebar, values=["HRYR", "HRZA", "HRYG", "HRYH"])
        self.airport_option.set("HRYR")
        self.airport_option.pack(pady=5, padx=20, fill="x")

        self.fetch_metar_btn = ctk.CTkButton(self.sidebar, text="Fetch Latest METAR (NOAA)", command=self.start_metar_fetch)
        self.fetch_metar_btn.pack(pady=5, padx=20)

        self.location_entry = ctk.CTkEntry(self.sidebar, placeholder_text="Location (e.g., Nyabihu, Rwanda)")
        self.location_entry.insert(0, "Nyabihu, Rwanda")
        self.location_entry.pack(pady=5, padx=20, fill="x")

        self.days_entry = ctk.CTkEntry(self.sidebar, placeholder_text="Days (1-14)")
        self.days_entry.insert(0, "7")
        self.days_entry.pack(pady=5, padx=20, fill="x")

        self.fetch_live_btn = ctk.CTkButton(self.sidebar, text="Fetch Live Forecast", command=self.start_live_fetch)
        self.fetch_live_btn.pack(pady=(10, 20), padx=20)

        self.backtest_label = ctk.CTkLabel(self.sidebar, text="Backtest (NOAA)", font=ctk.CTkFont(size=16, weight="bold"))
        self.backtest_label.pack(pady=(10, 5))

        self.backtest_train = ctk.CTkEntry(self.sidebar, placeholder_text="Train years (e.g., 1997-2012)")
        self.backtest_train.insert(0, "2013-2013")
        self.backtest_train.pack(pady=5, padx=20, fill="x")

        self.backtest_val = ctk.CTkEntry(self.sidebar, placeholder_text="Val years (e.g., 2013-2014)")
        self.backtest_val.insert(0, "2014-2014")
        self.backtest_val.pack(pady=5, padx=20, fill="x")

        self.backtest_test = ctk.CTkEntry(self.sidebar, placeholder_text="Test years (e.g., 2015-2015)")
        self.backtest_test.insert(0, "2015-2015")
        self.backtest_test.pack(pady=5, padx=20, fill="x")

        self.run_backtest_btn = ctk.CTkButton(self.sidebar, text="Run Backtest", command=self.start_backtest)
        self.run_backtest_btn.pack(pady=(5, 20), padx=20)
        
        self.train_btn = ctk.CTkButton(self.sidebar, text="Train Models", command=self.start_training)
        self.train_btn.pack(pady=10, padx=20)
        
        self.predict_btn = ctk.CTkButton(self.sidebar, text="Run Predictions", command=self.run_predictions, state="disabled")
        self.predict_btn.pack(pady=10, padx=20)

        self.open_plots_btn = ctk.CTkButton(self.sidebar, text="Open Plots Folder", command=self.open_plot_folder, state="disabled")
        self.open_plots_btn.pack(pady=10, padx=20)

        # Main Content
        self.main_frame = ctk.CTkFrame(self)
        self.main_frame.pack(side="right", fill="both", expand=True, padx=20, pady=20)
        
        self.status_label = ctk.CTkLabel(self.main_frame, text="System Ready", font=ctk.CTkFont(size=16))
        self.status_label.pack(pady=10)
        
        self.progress = ctk.CTkProgressBar(self.main_frame)
        self.progress.pack(pady=5, padx=20, fill="x")
        self.progress.set(0)

        # Dashboard / Image Area
        self.image_container = ctk.CTkFrame(self.main_frame)
        self.image_container.pack(pady=10, padx=20, fill="both", expand=True)
        
        self.image_label = ctk.CTkLabel(self.image_container, text="Graphs will appear here after prediction")
        self.image_label.pack(expand=True)

        self.log_box = ctk.CTkTextbox(self.main_frame, height=150)
        self.log_box.pack(pady=10, padx=20, fill="x")

    def log(self, message):
        self.log_box.insert("end", f"> {message}\n")
        self.log_box.see("end")

    def open_plot_folder(self):
        os.startfile(os.path.abspath(self.viz.output_dir))

    def start_training(self):
        self.train_btn.configure(state="disabled")
        self.status_label.configure(text="Training Neural Networks...")
        self.progress.set(0.1)
        
        thread = threading.Thread(target=self.train_thread)
        thread.start()

    def start_metar_fetch(self):
        self.fetch_metar_btn.configure(state="disabled")
        self.status_label.configure(text="Fetching METAR...")
        self.progress.set(0.1)
        thread = threading.Thread(target=self.metar_fetch_thread)
        thread.start()

    def metar_fetch_thread(self):
        try:
            icao = self.airport_option.get().strip()
            metar_text, parsed, flight_rules, rationale = self.engine.fetch_latest_noaa_metar(icao)
            self.progress.set(1.0)
            self.after(0, lambda: self.metar_fetch_done(icao, metar_text, parsed, flight_rules, rationale))
        except Exception as error:
            err_msg = str(error)
            self.after(0, lambda m=err_msg: messagebox.showerror("METAR Error", m))
            self.after(0, lambda: self.fetch_metar_btn.configure(state="normal"))
            self.after(0, lambda: self.progress.set(0))

    def metar_fetch_done(self, icao, metar_text, parsed, flight_rules, rationale):
        self.fetch_metar_btn.configure(state="normal")
        self.status_label.configure(text=f"METAR Loaded ({icao})")
        self.open_plots_btn.configure(state="normal")
        self.log(f"METAR time (UTC): {metar_text.reported_at_utc or 'unknown'}")
        self.log(f"RAW: {metar_text.raw_metar}")
        self.log(f"Temp/Dew (C): {parsed.temperature_c}/{parsed.dewpoint_c}  QNH(hPa): {parsed.qnh_hpa}")
        self.log(f"Wind: dir={parsed.wind_dir_deg} speed={parsed.wind_speed_kt}kt gust={parsed.wind_gust_kt}kt")
        self.log(f"Vis: {parsed.visibility_m} m  Ceiling: {parsed.ceiling_ft_agl} ft AGL")
        self.log(f"Flight rules: {flight_rules} ({rationale})")

    def start_live_fetch(self):
        self.fetch_live_btn.configure(state="disabled")
        self.status_label.configure(text="Fetching Live Forecast...")
        self.progress.set(0.1)
        self.log("Fetching live weather data from WorldWeatherOnline...")

        thread = threading.Thread(target=self.live_fetch_thread)
        thread.start()

    def live_fetch_thread(self):
        try:
            location = self.location_entry.get().strip() or "Nyabihu, Rwanda"
            try:
                days = int(self.days_entry.get().strip() or "7")
            except ValueError:
                days = 7

            resolved, forecast_days, _ = self.engine.fetch_live_forecast(location, days=days)
            if not forecast_days:
                raise RuntimeError("No forecast data returned.")

            title = f"Live Forecast: {resolved or location} (Max/Min Temp)"
            self.viz.plot_live_forecast(forecast_days, title=title)

            self.progress.set(1.0)
            self.after(0, lambda r=resolved, loc=location, n=len(forecast_days): self.live_fetch_done(r, loc, n))
        except Exception as error:
            err_msg = str(error)
            self.after(0, lambda m=err_msg: messagebox.showerror("Live Fetch Error", m))
            self.after(0, lambda: self.fetch_live_btn.configure(state="normal"))
            self.after(0, lambda: self.progress.set(0))

    def live_fetch_done(self, resolved, location, n_days):
        self.status_label.configure(text="Live Forecast Ready")
        self.fetch_live_btn.configure(state="normal")
        self.open_plots_btn.configure(state="normal")
        self.log(f"Fetched {n_days} day(s) for: {resolved or location}")
        self.display_image(os.path.join(self.viz.output_dir, "Live_Forecast.png"))

    def start_backtest(self):
        self.run_backtest_btn.configure(state="disabled")
        self.status_label.configure(text="Running Backtest...")
        self.progress.set(0.1)
        self.log("Running NOAA baseline backtest (this can take a while on first run due to downloads)...")
        thread = threading.Thread(target=self.backtest_thread)
        thread.start()

    def backtest_thread(self):
        try:
            icao = self.airport_option.get().strip()
            train = self.backtest_train.get().strip() or "2013-2013"
            val = self.backtest_val.get().strip() or "2014-2014"
            test = self.backtest_test.get().strip() or "2015-2015"

            cmd = [
                "python",
                "backtest_airport_baseline.py",
                "--airport",
                icao,
                "--train",
                train,
                "--val",
                val,
                "--test",
                test,
                "--lookback",
                "48",
            ]
            result = subprocess.run(cmd, capture_output=True, text=True, cwd=os.path.abspath(os.getcwd()))
            if result.returncode != 0:
                raise RuntimeError(result.stderr.strip() or result.stdout.strip() or "Backtest failed.")

            self.progress.set(1.0)
            self.after(0, lambda out=result.stdout: self.backtest_done(icao, out))
        except Exception as error:
            err_msg = str(error)
            self.after(0, lambda m=err_msg: messagebox.showerror("Backtest Error", m))
            self.after(0, lambda: self.run_backtest_btn.configure(state="normal"))
            self.after(0, lambda: self.progress.set(0))

    def backtest_done(self, icao, output):
        self.run_backtest_btn.configure(state="normal")
        self.status_label.configure(text=f"Backtest Complete ({icao})")
        self.open_plots_btn.configure(state="normal")
        for line in (output or "").splitlines():
            if line.strip():
                self.log(line.strip())

    def train_thread(self):
        try:
            self.log("Step 1: Loading 20 years of weather data...")
            self.training_data = self.engine.run_full_pipeline()
            # training_data is (df, X_reg, y_reg)
            self.progress.set(1.0)
            self.log("Step 2: Training both Predictor and Classifier complete.")
            self.after(0, self.training_done)
        except Exception as error:
            err_msg = str(error)
            self.after(0, lambda m=err_msg: messagebox.showerror("Training Error", m))
            self.after(0, lambda: self.train_btn.configure(state="normal"))

    def training_done(self):
        self.status_label.configure(text="Model Ready")
        self.predict_btn.configure(state="normal")
        self.train_btn.configure(state="normal")
        self.log("Ready to generate predictions.")

    def run_predictions(self):
        self.status_label.configure(text="Generating Visualizations...")
        self.log("Calculating predictions and generating comparison charts...")
        
        # We'll run visualization on a thread too
        thread = threading.Thread(target=self.predict_thread)
        thread.start()

    def predict_thread(self):
        try:
            df, X_reg, y_reg = self.training_data
            
            # Predict
            pred_features = self.engine.predictor.predict(X_reg)
            pred_classes = self.engine.classifier.predict(self.engine.scaler.transform(pred_features))
            
            actual_classes = df['ClassCode'].values[365:] # Match the offset
            
            # Generate Plots
            # 1. Classes plot
            self.viz.plot_classes(actual_classes, pred_classes)
            
            # 2. Key feature comparison (Max Temp)
            self.viz.plot_comparison(y_reg, pred_features, 0) # Max Temp
            
            self.after(0, self.display_results)
        except Exception as error:
            # Capturing the error in a local variable for the lambda
            err_msg = str(error)
            self.after(0, lambda m=err_msg: messagebox.showerror("Prediction Error", m))

    def display_results(self):
        # Load the newly created image
        self.display_image(os.path.join(self.viz.output_dir, "Classes_Comparison.png"))
            
        self.status_label.configure(text="Predictions Complete")
        self.open_plots_btn.configure(state="normal")
        self.log("Results visualised. You can also click 'Open Plots Folder' to see detailed charts for all features.")

    def display_image(self, img_path):
        if os.path.exists(img_path):
            img = Image.open(img_path)
            img_ctk = ctk.CTkImage(light_image=img, dark_image=img, size=(750, 350))
            self.image_label.configure(image=img_ctk, text="")

if __name__ == "__main__":
    app = WeatherApp()
    app.mainloop()
