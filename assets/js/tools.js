
import { supabase } from "./supabase-client.js";

document.addEventListener("DOMContentLoaded", async () => {

    let currentUser = null;
    let guestMode = true;
    let authSubscription = null;

    const $ = (id) => document.getElementById(id);

    // ==========================================
    // AUTHENTICATION
    // ==========================================

    async function initializeAuth() {

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error("Authentication error:", error.message);
        }

        currentUser = data?.session?.user || null;
        guestMode = !currentUser;

        updateAccountInterface();
    }

    function updateAccountInterface() {

        const guestNotice = $("guestNotice");

        if (guestNotice) {
            guestNotice.style.display = guestMode ? "block" : "none";
        }
    }

    // ==========================================
    // LOGIN CHECK
    // ==========================================

    function requireLogin() {

        if (guestMode || !currentUser) {

            alert("Please log in to save your personal health records.");

            return false;
        }

        return true;
    }

    // ==========================================
    // SAVE TO SUPABASE
    // ==========================================

    async function saveHealthEntry(entry) {

        if (!requireLogin()) return false;

        const record = {
            user_id: currentUser.id,
            entry_type: entry.entry_type,
            value: String(entry.value),
            unit: entry.unit || "",
            recorded_at: entry.recorded_at || new Date().toISOString(),
            notes: entry.notes || ""
        };

        const { error } = await supabase
            .from("health_entries")
            .insert(record);

        if (error) {

            console.error("Save error:", error.message);

            alert("Unable to save your record. Please try again.");

            return false;
        }

        alert("Your health record has been saved successfully.");

        await loadHistory();

        notifyDashboard();

        return true;
    }

    // ==========================================
    // DASHBOARD UPDATE EVENT
    // ==========================================

    function notifyDashboard() {

        document.dispatchEvent(
            new CustomEvent("healthRecordUpdated")
        );

        window.dispatchEvent(
            new CustomEvent("lifeWithHope:healthUpdated")
        );
    }

    // ==========================================
    // LOAD USER HISTORY
    // ==========================================

    async function loadHistory() {

        const historyContainer = $("historyResults");

        if (!historyContainer) return;

        if (!currentUser) {

            historyContainer.innerHTML =
                "<p>Please log in to view your saved health records.</p>";

            return;
        }

        const userId = currentUser.id;

        const { data, error } = await supabase
            .from("health_entries")
            .select("*")
            .eq("user_id", userId)
            .order("recorded_at", { ascending: false });

        if (error) {

            console.error("History error:", error.message);

            historyContainer.textContent =
                "Unable to load your health history.";

            return;
        }

        // Prevent an old request from rendering after account changes.
        if (!currentUser || currentUser.id !== userId) return;

        if (!data || data.length === 0) {

            historyContainer.textContent =
                "No saved health records yet.";

            return;
        }

        historyContainer.innerHTML = data.map((record) => `

            <div class="card mb-2">

                <div class="card-body">

                    <h6>${escapeHTML(record.entry_type)}</h6>

                    <p class="mb-1">
                        <strong>${escapeHTML(record.value)}</strong>
                        ${escapeHTML(record.unit || "")}
                    </p>

                    <small>
                        ${escapeHTML(formatDate(record.recorded_at))}
                    </small>

                    ${record.notes ? `

                        <p class="mt-2 mb-0">
                            ${escapeHTML(record.notes)}
                        </p>

                    ` : ""}

                    <button
                        class="btn btn-sm btn-outline-danger mt-2"
                        type="button"
                        data-delete-id="${escapeHTML(record.id)}">

                        <i class="bi bi-trash"></i>
                        Delete

                    </button>

                </div>

            </div>

        `).join("");
    }

    // ==========================================
    // DELETE RECORD
    // ==========================================

    async function deleteHealthEntry(id) {

        if (!requireLogin()) return;

        if (!confirm("Are you sure you want to delete this record?")) {
            return;
        }

        const userId = currentUser.id;

        const { data, error } = await supabase
            .from("health_entries")
            .delete()
            .eq("id", id)
            .eq("user_id", userId)
            .select("id");

        if (error) {

            console.error("Delete error:", error.message);

            alert("Unable to delete this record.");

            return;
        }

        if (!data || data.length === 0) {

            alert("Record not found or you do not have permission to delete it.");

            return;
        }

        alert("Record deleted successfully.");

        await loadHistory();

        notifyDashboard();
    }

    // ==========================================
    // BLOOD PRESSURE
    // ==========================================

    const bpForm = $("bpForm");

    if (bpForm) {

        bpForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const systolic = Number($("systolic")?.value);
            const diastolic = Number($("diastolic")?.value);
            const notes = $("bpNotes")?.value?.trim() || "";

            if (
                !Number.isFinite(systolic) ||
                !Number.isFinite(diastolic) ||
                !Number.isInteger(systolic) ||
                !Number.isInteger(diastolic) ||
                systolic <= 0 ||
                diastolic <= 0 ||
                systolic > 400 ||
                diastolic > 300 ||
                systolic <= diastolic
            ) {

                alert("Please enter valid systolic and diastolic values.");

                return;
            }

            const saved = await saveHealthEntry({

                entry_type: "Blood Pressure",
                value: `${systolic}/${diastolic}`,
                unit: "mmHg",
                notes

            });

            if (saved) {
                bpForm.reset();
            }

        });
    }

    // ==========================================
    // BLOOD GLUCOSE
    // ==========================================

    const glucoseForm = $("glucoseForm");

    if (glucoseForm) {

        glucoseForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const value = Number($("glucoseValue")?.value);
            const unit = $("glucoseUnit")?.value || "mg/dL";
            const notes = $("glucoseNotes")?.value?.trim() || "";

            if (
                !Number.isFinite(value) ||
                value <= 0 ||
                value > 2000
            ) {

                alert("Please enter a valid blood glucose value.");

                return;
            }

            if (!["mg/dL", "mmol/L"].includes(unit)) {

                alert("Please select a valid glucose unit.");

                return;
            }

            const saved = await saveHealthEntry({

                entry_type: "Blood Glucose",
                value,
                unit,
                notes

            });

            if (saved) {
                glucoseForm.reset();
            }

        });
    }

    // ==========================================
    // FLUID INTAKE
    // ==========================================

    const fluidForm = $("fluidForm");

    if (fluidForm) {

        fluidForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const amount = Number($("fluidAmount")?.value);
            const notes = $("fluidNotes")?.value?.trim() || "";

            if (
                !Number.isFinite(amount) ||
                amount <= 0 ||
                amount > 20000
            ) {

                alert("Please enter a valid fluid amount.");

                return;
            }

            const saved = await saveHealthEntry({

                entry_type: "Fluid Intake",
                value: amount,
                unit: "mL",
                notes

            });

            if (saved) {
                fluidForm.reset();
            }

        });
    }

    // ==========================================
    // BMI CALCULATOR
    // ==========================================

    const bmiForm = $("bmiForm");

    if (bmiForm) {

        bmiForm.addEventListener("submit", (event) => {

            event.preventDefault();

            const weight = Number($("bmiWeight")?.value);
            const height = Number($("bmiHeight")?.value);

            if (
                !Number.isFinite(weight) ||
                !Number.isFinite(height) ||
                weight <= 0 ||
                height <= 0
            ) {

                alert("Please enter valid weight and height.");

                return;
            }

            if (weight > 500 || height > 300) {

                alert("Please check your weight and height values.");

                return;
            }

            const heightMeters = height / 100;

            const bmi = weight / (heightMeters * heightMeters);

            let category = "";

            if (bmi < 18.5) {

                category = "Underweight";

            } else if (bmi < 25) {

                category = "Normal weight";

            } else if (bmi < 30) {

                category = "Overweight";

            } else {

                category = "Obesity";

            }

            const result = $("bmiResult");

            if (result) {

                result.innerHTML = `

                    <div class="alert alert-info">

                        <h5>BMI: ${bmi.toFixed(1)}</h5>

                        <p class="mb-0">
                            ${category}
                        </p>

                    </div>

                `;
            }

        });
    }

    // ==========================================
    // HEALTH NOTES
    // ==========================================

    const notesForm = $("healthNotesForm");

    if (notesForm) {

        notesForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const notes = $("healthNotes")?.value?.trim();

            if (!notes) {

                alert("Please enter your health notes.");

                return;
            }

            const saved = await saveHealthEntry({

                entry_type: "Health Notes",
                value: notes,
                unit: "",
                notes: ""

            });

            if (saved) {
                notesForm.reset();
            }

        });
    }

    // ==========================================
    // HISTORY DELETE BUTTONS
    // ==========================================

    const historyContainer = $("historyResults");

    if (historyContainer) {

        historyContainer.addEventListener("click", async (event) => {

            const button = event.target.closest("[data-delete-id]");

            if (!button) return;

            button.disabled = true;

            try {

                await deleteHealthEntry(button.dataset.deleteId);

            } finally {

                button.disabled = false;

            }

        });
    }

    // ==========================================
    // HELPERS
    // ==========================================

    function escapeHTML(value) {

        return String(value).replace(/[&<>"']/g, (character) => ({

            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"

        })[character]);

    }

    function formatDate(value) {

        if (!value) return "";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "";

        return date.toLocaleString("en-PH", {

            dateStyle: "medium",
            timeStyle: "short"

        });

    }

    // ==========================================
    // INITIALIZE
    // ==========================================

    await initializeAuth();

    await loadHistory();

    // ==========================================
    // AUTH STATE CHANGES
    // ==========================================

    const { data: authData } = supabase.auth.onAuthStateChange(
        (_event, session) => {

            currentUser = session?.user || null;
            guestMode = !currentUser;

            updateAccountInterface();

            // Defer Supabase queries outside the auth callback.
            setTimeout(() => {
                loadHistory();
            }, 0);

        }
    );

    authSubscription = authData?.subscription;

});
