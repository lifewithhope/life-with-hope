
import { supabase } from "./supabase-client.js";

// =====================================================
// LIFE WITH HOPE - MEAL PLANNER
// Supabase cloud sync + account-specific local cache
// =====================================================

document.addEventListener("DOMContentLoaded", async () => {
    const STORAGE_KEY = "plannedRecipes";
    const RECIPE_KEY = "lifeWithHopeRecipes";

    const KEYS = {
        groceries: "lifeWithHopeGroceries",
        food: "lifeWithHopeFoodIntake",
        fluid: "lifeWithHopeFluidIntake",
        substitutions: "lifeWithHopeSubstitutions",
        reminders: "lifeWithHopeReminders",
        templates: "lifeWithHopeMealTemplates",
        inventory: "lifeWithHopeInventory"
    };

    const ALL_KEYS = [STORAGE_KEY, RECIPE_KEY, ...Object.values(KEYS)];
    const $ = id => document.getElementById(id);

    const today = () => {
        const d = new Date();
        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, "0"),
            String(d.getDate()).padStart(2, "0")
        ].join("-");
    };

    const makeId = () =>
        crypto.randomUUID
            ? crypto.randomUUID()
            : "id_" + Date.now() + "_" + Math.random().toString(36).slice(2);

    const money = value =>
        "₱" + Number(value || 0).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const addText = (parent, tag, cls, text) => {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        el.textContent = text ?? "";
        parent.appendChild(el);
        return el;
    };

    const button = (label, cls, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = cls;
        b.textContent = label;
        b.addEventListener("click", fn);
        return b;
    };

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[c]));

    // -----------------------------------------------------
    // ACCOUNT AND STORAGE
    // -----------------------------------------------------

    let currentUser = null;
    let guestMode = true;
    let cloudReady = false;
    let cloudTimer = null;
    let cloudQueue = Promise.resolve();
    let memoryStorage = {};

    const cachePrefix = () =>
        currentUser ? `lwh_meal_${currentUser.id}_` : "lwh_meal_guest_";

    function getStorage(key) {
        const fullKey = cachePrefix() + key;

        try {
            const value = localStorage.getItem(fullKey);
            if (value !== null) return value;
        } catch (error) {
            console.warn("Local cache read error:", error);
        }

        return memoryStorage[key] ?? null;
    }

    function setStorage(key, value) {
        memoryStorage[key] = String(value);

        if (!guestMode && currentUser) {
            try {
                localStorage.setItem(cachePrefix() + key, String(value));
            } catch (error) {
                console.warn("Local cache write error:", error);
            }

            scheduleCloudSave();
        }
    }

    function removeStorage(key) {
        delete memoryStorage[key];

        if (!guestMode && currentUser) {
            localStorage.removeItem(cachePrefix() + key);
            scheduleCloudSave();
        }
    }

    function load(key) {
        try {
            const value = JSON.parse(getStorage(key) || "[]");
            return Array.isArray(value) ? value : [];
        } catch {
            return [];
        }
    }

    function save(key, data) {
        setStorage(key, JSON.stringify(data));
    }

    function getMeals() {
        return load(STORAGE_KEY);
    }

    function saveMeals(data) {
        save(STORAGE_KEY, data);
    }

    function showAccountMessage(message, type = "info") {
        let banner = $("mealAccountMessage");

        if (!banner) {
            banner = document.createElement("div");
            banner.id = "mealAccountMessage";
            banner.className = "alert no-print mb-4";
            const main = document.querySelector("main");
            main.prepend(banner);
        }

        banner.className = `alert alert-${type} no-print mb-4`;
        banner.textContent = message;
    }

    function requireLogin() {
        if (guestMode || !currentUser) {
            alert("Please log in to save your personal Meal Planner records.");
            return false;
        }
        return true;
    }

    function collectCloudData() {
        const data = {};

        ALL_KEYS.forEach(key => {
            const value = getStorage(key);
            if (value !== null) {
                try {
                    data[key] = JSON.parse(value);
                } catch {
                    data[key] = value;
                }
            }
        });

        data.updatedAt = new Date().toISOString();
        return data;
    }

    async function saveCloudData() {
        if (guestMode || !currentUser || !cloudReady) return;

        const payload = {
            user_id: currentUser.id,
            data: collectCloudData(),
            updated_at: new Date().toISOString()
        };

        cloudQueue = cloudQueue.then(async () => {
            const { error } = await supabase
                .from("meal_planner_data")
                .upsert(payload, { onConflict: "user_id" });

            if (error) {
                console.error("Meal Planner cloud save error:", error);
                showAccountMessage(
                    "Your changes could not be synchronized. Please check your internet connection and try again.",
                    "warning"
                );
            }
        });

        await cloudQueue;
    }

    function scheduleCloudSave() {
        if (guestMode || !currentUser || !cloudReady) return;

        clearTimeout(cloudTimer);
        cloudTimer = setTimeout(saveCloudData, 800);
    }

    async function initializeAccount() {
        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error("Session error:", error);
        }

        currentUser = data?.session?.user || null;
        guestMode = !currentUser;

        if (!currentUser) {
            cloudReady = true;
            memoryStorage = {};
            showAccountMessage(
                "Guest mode: You can explore the Meal Planner, but personal records cannot be saved. Log in to save and synchronize your records.",
                "warning"
            );
            return;
        }

        showAccountMessage("Loading your personal Meal Planner records...", "info");

        const { data: cloudRecord, error: cloudError } = await supabase
            .from("meal_planner_data")
            .select("data")
            .eq("user_id", currentUser.id)
            .maybeSingle();

        if (cloudError) {
            console.error("Meal Planner loading error:", cloudError);
            showAccountMessage(
                "Unable to load your cloud records. Please refresh the page or check your connection.",
                "danger"
            );
            cloudReady = false;
            return;
        }

        const cloudData = cloudRecord?.data || {};

        ALL_KEYS.forEach(key => {
            if (Object.prototype.hasOwnProperty.call(cloudData, key)) {
                const value = JSON.stringify(cloudData[key]);
                memoryStorage[key] = value;
                localStorage.setItem(cachePrefix() + key, value);
            } else {
                memoryStorage[key] = null;
            }
        });

        cloudReady = true;

        showAccountMessage(
            "Logged in: Your Meal Planner is connected to your personal account and cloud synchronization is enabled.",
            "success"
        );
    }

    // Wait for the account and cloud data before displaying records.
    await initializeAccount();

    // -----------------------------------------------------
    // NAVIGATION
    // -----------------------------------------------------

    function showSection(id) {
        document.querySelectorAll(".feature-section").forEach(section => {
            section.classList.toggle("active", section.id === id);
        });

        document.querySelectorAll("[data-section]").forEach(b => {
            const active = b.dataset.section === id;
            b.classList.toggle("btn-success", active);
            b.classList.toggle("btn-outline-success", !active);
        });
    }

    document.querySelectorAll("[data-section]").forEach(b => {
        b.addEventListener("click", () => showSection(b.dataset.section));
    });

    // -----------------------------------------------------
    // MEAL FORM
    // -----------------------------------------------------

    function resetForm() {
        $("mealForm").reset();
        $("mealId").value = "";
        $("mealRecipeId").value = "";
        $("mealDate").value = today();
        $("formHeading").textContent = "Add a Meal";
    }

    function recipeLibrary() {
        return load(RECIPE_KEY);
    }

    function syncMealToRecipe(meal) {
        const recipes = recipeLibrary();

        let recipe =
            recipes.find(r => r.id === meal.recipeId) ||
            recipes.find(r => r.sourceMealId === meal.id);

        const ingredients = (meal.ingredients || meal.actualIngredients || "")
            .split("\n")
            .map(x => x.trim())
            .filter(Boolean);

        const data = {
            name: meal.name,
            category: meal.meal || meal.category || "Other",
            ingredients,
            instructions: meal.cookingNotes || "",
            serving: meal.servingSize || "",
            icon: "🍽️",
            source: "meal-planner",
            sourceMealId: meal.id,
            updatedAt: new Date().toISOString()
        };

        if (recipe) {
            Object.assign(recipe, data);
        } else {
            recipe = {
                id: "meal-recipe-" + meal.id,
                ...data,
                createdAt: new Date().toISOString()
            };
            recipes.push(recipe);
        }

        meal.recipeId = recipe.id;
        save(RECIPE_KEY, recipes);
        return meal;
    }

    function renderMealCard(meal) {
        const card = document.createElement("div");
        card.className = "meal-card";

        addText(card, "h5", "", meal.name || "Untitled Recipe");

        const status = (meal.status || "Planned").toLowerCase();

        addText(
            card,
            "span",
            "badge status-badge " +
                (status === "completed" ? "bg-success" : "bg-primary"),
            status === "completed" ? "Completed" : "Planned"
        );

        addText(card, "div", "mb-1", "Meal: " + (meal.meal || meal.category || "Not specified"));

        addText(
            card,
            "div",
            "small text-muted mb-2",
            "Date: " + (meal.date || "Not specified") +
                (meal.time ? " | Time: " + meal.time : "")
        );

        if (meal.servingSize) {
            addText(card, "div", "mb-2", "Serving: " + meal.servingSize);
        }

        if (meal.favorite) {
            addText(card, "span", "badge bg-warning text-dark mb-2", "★ Favorite");
        }

        [
            ["Original Ingredients", meal.ingredients],
            ["Actual Ingredients Used", meal.actualIngredients],
            ["Additional Ingredients", meal.additionalIngredients],
            ["Cooking Notes", meal.cookingNotes]
        ].forEach(([label, value]) => {
            if (!value) return;
            const wrapper = document.createElement("div");
            wrapper.className = "mb-2";
            addText(wrapper, "div", "meal-label", label);
            addText(wrapper, "div", "meal-content", value);
            card.appendChild(wrapper);
        });

        if (meal.cost) {
            addText(card, "div", "mb-2", "Estimated Cost: " + money(meal.cost));
        }

        const nutrition = meal.nutrition || {};
        const labels = {
            calories: "Calories (kcal)",
            protein: "Protein (g)",
            carbs: "Carbs (g)",
            fat: "Fat (g)",
            sodium: "Sodium (mg)",
            potassium: "Potassium (mg)",
            phosphorus: "Phosphorus (mg)",
            fiber: "Fiber (g)"
        };

        const entered = Object.keys(labels).filter(
            key => nutrition[key] !== "" &&
                nutrition[key] !== undefined &&
                nutrition[key] !== null
        );

        if (entered.length) {
            addText(card, "div", "meal-label mt-2", "Nutritional Information");
            entered.forEach(key => {
                addText(card, "div", "small-muted", labels[key] + ": " + nutrition[key]);
            });
        }

        const actions = document.createElement("div");
        actions.className = "d-flex gap-2 mt-3 no-print flex-wrap";

        actions.append(
            button(
                status === "completed" ? "Mark as Planned" : "Mark Completed",
                "btn btn-outline-success btn-sm",
                () => toggleMealStatus(meal.id)
            ),
            button("Edit", "btn btn-outline-primary btn-sm", () => editMeal(meal.id)),
            button("Delete", "btn btn-outline-danger btn-sm", () => deleteMeal(meal.id)),
            button(
                meal.favorite ? "★ Unfavorite" : "☆ Favorite",
                "btn btn-outline-warning btn-sm",
                () => toggleFavorite(meal.id)
            ),
            button("Use as Template", "btn btn-outline-secondary btn-sm", () => useTemplate(meal))
        );

        card.appendChild(actions);
        return card;
    }

    function renderMeals() {
        const meals = getMeals();
        const date = $("filterDate").value;
        const search = $("searchMeal").value.toLowerCase().trim();
        const category = $("filterCategory").value;
        const favoritesOnly = $("showFavorites").dataset.active === "true";

        const filtered = meals.filter(m =>
            (!date || m.date === date) &&
            (!category || (m.meal || m.category) === category) &&
            (!search || (m.name || "").toLowerCase().includes(search)) &&
            (!favoritesOnly || m.favorite)
        );

        filtered.sort((a, b) =>
            (a.date || "").localeCompare(b.date || "") ||
            (a.time || "").localeCompare(b.time || "")
        );

        $("mealResults").replaceChildren();
        $("plannedMealResults").replaceChildren();

        const planned = filtered.filter(
            m => (m.status || "Planned").toLowerCase() !== "completed"
        );

        if (!planned.length) {
            addText(
                $("plannedMealResults"),
                "div",
                "empty-message",
                "No planned meals found for the selected filters."
            );
        }

        planned.forEach(m => {
            $("plannedMealResults").appendChild(renderMealCard(m));
        });

        if (!filtered.length) {
            addText(
                $("mealResults"),
                "div",
                "empty-message",
                "No meal entries found for the selected filters."
            );
        }

        filtered.forEach(m => {
            $("mealResults").appendChild(renderMealCard(m));
        });

        updateDashboard();
    }

    function editMeal(id) {
        if (!requireLogin()) return;

        const meal = getMeals().find(x => x.id === id);
        if (!meal) return;

        if (meal.ingredientsDeducted) {
            alert("This meal has already been deducted from inventory. Its ingredient quantities cannot be edited.");
            return;
        }

        $("mealId").value = meal.id;
        $("mealRecipeId").value = meal.recipeId || "";
        $("mealName").value = meal.name || "";
        $("mealCategory").value = meal.meal || meal.category || "";
        $("mealDate").value = meal.date || "";
        $("mealTime").value = meal.time || "";
        $("servingSize").value = meal.servingSize || "";
        $("mealCost").value = meal.cost || "";
        $("mealIngredients").value = meal.ingredients || "";
        $("actualIngredients").value = meal.actualIngredients || "";
        $("additionalIngredients").value = meal.additionalIngredients || "";
        $("cookingNotes").value = meal.cookingNotes || "";
        $("mealFavorite").checked = !!meal.favorite;

        const n = meal.nutrition || {};
        ["calories", "protein", "carbs", "fat", "sodium", "potassium", "phosphorus", "fiber"]
            .forEach(k => $(k).value = n[k] ?? "");

        $("formHeading").textContent = "Edit Meal";
        showSection("plannerSection");
        $("mealForm").scrollIntoView({ behavior: "smooth" });
    }

    function deleteMeal(id) {
        if (!requireLogin()) return;

        const meal = getMeals().find(x => x.id === id);

        if (meal?.ingredientsDeducted) {
            alert("This meal has already been deducted from inventory. It cannot be deleted.");
            return;
        }

        if (!confirm("Are you sure you want to delete this meal?")) return;

        saveMeals(getMeals().filter(x => x.id !== id));
        renderAll();
    }

    function toggleFavorite(id) {
        if (!requireLogin()) return;

        const meals = getMeals();
        const meal = meals.find(x => x.id === id);

        if (meal) meal.favorite = !meal.favorite;

        saveMeals(meals);
        renderAll();
    }

    function useTemplate(meal) {
        if (!requireLogin()) return;

        $("mealId").value = "";
        $("mealRecipeId").value = meal.recipeId || "";
        $("mealName").value = meal.name || "";
        $("mealCategory").value = meal.meal || meal.category || "";
        $("mealDate").value = today();
        $("mealTime").value = meal.time || "";
        $("servingSize").value = meal.servingSize || "";
        $("mealCost").value = meal.cost || "";
        $("mealIngredients").value = meal.ingredients || "";
        $("actualIngredients").value = meal.actualIngredients || "";
        $("additionalIngredients").value = meal.additionalIngredients || "";
        $("cookingNotes").value = meal.cookingNotes || "";
        $("mealFavorite").checked = !!meal.favorite;

        const n = meal.nutrition || {};
        ["calories", "protein", "carbs", "fat", "sodium", "potassium", "phosphorus", "fiber"]
            .forEach(k => $(k).value = n[k] ?? "");

        $("formHeading").textContent = "Create Meal from Existing Plan";
        showSection("plannerSection");
        $("mealForm").scrollIntoView({ behavior: "smooth" });
    }

    $("mealForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const meals = getMeals();
        const id = $("mealId").value;
        const index = meals.findIndex(m => m.id === id);
        const old = index >= 0 ? meals[index] : {};

        if (old.ingredientsDeducted) {
            alert("This meal was already deducted from inventory and cannot be edited.");
            return;
        }

        const nutrition = {};
        ["calories", "protein", "carbs", "fat", "sodium", "potassium", "phosphorus", "fiber"]
            .forEach(k => nutrition[k] = $(k).value);

        let meal = {
            ...old,
            id: id || makeId(),
            recipeId: $("mealRecipeId").value || old.recipeId || "",
            name: $("mealName").value.trim(),
            category: $("mealCategory").value,
            meal: $("mealCategory").value,
            date: $("mealDate").value,
            time: $("mealTime").value,
            servingSize: $("servingSize").value.trim(),
            cost: $("mealCost").value,
            ingredients: $("mealIngredients").value.trim(),
            actualIngredients: $("actualIngredients").value.trim(),
            additionalIngredients: $("additionalIngredients").value.trim(),
            cookingNotes: $("cookingNotes").value.trim(),
            nutrition,
            favorite: $("mealFavorite").checked,
            status: old.status || "Planned",
            updatedAt: new Date().toISOString()
        };

        if (index >= 0) {
            meals[index] = meal;
        } else {
            meal.createdAt = new Date().toISOString();
            meals.unshift(meal);
        }

        try {
            meal = syncMealToRecipe(meal);
            const position = meals.findIndex(x => x.id === meal.id);
            meals[position] = meal;
            saveMeals(meals);
            resetForm();
            renderAll();
            alert("Meal saved. Its recipe is also available in your account's recipe library.");
        } catch (error) {
            alert("Unable to save meal: " + error.message);
        }
    });

    $("cancelEdit").addEventListener("click", resetForm);

    // -----------------------------------------------------
    // INVENTORY AND INGREDIENTS
    // -----------------------------------------------------

    function parseIngredients(text) {
        return String(text || "").split("\n").map(line => {
            const parts = line.split("|").map(x => x.trim());

            if (
                parts.length < 3 ||
                !parts[0] ||
                !parts[1] ||
                !parts[2] ||
                !Number.isFinite(Number(parts[1])) ||
                Number(parts[1]) <= 0
            ) return null;

            return {
                name: parts[0],
                quantity: Number(parts[1]),
                unit: parts[2]
            };
        }).filter(Boolean);
    }

    function processInventoryDeduction(meal) {
        if (meal.ingredientsDeducted) {
            return { deducted: 0, shortages: [] };
        }

        const parsed = parseIngredients(meal.actualIngredients || "");

        if (!parsed.length) {
            return { deducted: 0, shortages: [], invalid: true };
        }

        const inventory = load(KEYS.inventory);
        const groceries = load(KEYS.groceries);
        let deducted = 0;
        const shortages = [];

        parsed.forEach(used => {
            const item = inventory.find(x =>
                x.name.toLowerCase() === used.name.toLowerCase() &&
                x.unit.toLowerCase() === used.unit.toLowerCase()
            );

            if (!item || Number(item.quantity) < used.quantity) {
                const missing = used.quantity - (item ? Number(item.quantity) : 0);

                shortages.push({ ...used, missing });

                if (item) {
                    item.quantity = Math.max(0, Number(item.quantity) - used.quantity);
                }

                groceries.push({
                    id: makeId(),
                    name: used.name,
                    quantity: missing + " " + used.unit + " (shortage)",
                    cost: "",
                    purchased: false,
                    sourceMealId: meal.id
                });
            } else {
                item.quantity = Number(item.quantity) - used.quantity;
                deducted++;
            }
        });

        save(KEYS.inventory, inventory);
        save(KEYS.groceries, groceries);

        meal.ingredientsDeducted = true;
        meal.deductedAt = new Date().toISOString();
        meal.deductionNote = shortages.length
            ? "Some ingredients were insufficient; shortages were added to the shopping list."
            : "Inventory deduction completed.";

        return { deducted, shortages };
    }

    function toggleMealStatus(id) {
        if (!requireLogin()) return;

        const meals = getMeals();
        const meal = meals.find(x => x.id === id);
        if (!meal) return;

        if ((meal.status || "Planned").toLowerCase() !== "completed") {
            if (meal.date >= today()) {
                if (!confirm("Mark this meal as Completed? Inventory will only be deducted after its scheduled date has passed.")) return;
                meal.status = "Completed";
            } else {
                if (!confirm("Mark this past meal as Completed and deduct the recorded actual ingredients from inventory?")) return;

                meal.status = "Completed";
                const result = processInventoryDeduction(meal);

                if (result.invalid) {
                    meal.status = "Planned";
                    alert("Please enter actual ingredients using this format first: Ingredient | quantity | unit.");
                    return;
                }

                if (result.shortages.length) {
                    alert("Meal completed. Some ingredients were insufficient and have been added to your shopping list.");
                } else {
                    alert("Meal completed and inventory updated.");
                }
            }
        } else {
            if (meal.ingredientsDeducted) {
                alert("This meal has already been deducted from inventory and cannot be changed back to Planned.");
                return;
            }
            meal.status = "Planned";
        }

        meal.updatedAt = new Date().toISOString();
        saveMeals(meals);
        renderAll();
    }

    $("inventoryForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.inventory);
        const name = $("inventoryName").value.trim();
        const unit = $("inventoryUnit").value.trim();
        const quantity = Number($("inventoryQuantity").value);

        const existing = items.find(x =>
            x.name.toLowerCase() === name.toLowerCase() &&
            x.unit.toLowerCase() === unit.toLowerCase()
        );

        if (existing) {
            existing.quantity = quantity;
        } else {
            items.push({ id: makeId(), name, quantity, unit });
        }

        save(KEYS.inventory, items);
        $("inventoryForm").reset();
        renderAll();
    });

    function renderInventory() {
        const items = load(KEYS.inventory);
        const root = $("inventoryResults");
        root.replaceChildren();

        if (!items.length) {
            addText(root, "div", "empty-message", "No inventory items recorded yet.");
            return;
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "inventory-row";

            addText(row, "div", "inventory-name fw-semibold", item.name);
            addText(row, "div", "", Number(item.quantity).toLocaleString() + " " + item.unit);
            addText(row, "div", "small-muted", "Remaining");

            row.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                if (!requireLogin()) return;

                if (confirm("Delete this inventory item?")) {
                    save(KEYS.inventory, items.filter(x => x.id !== item.id));
                    renderAll();
                }
            }));

            root.appendChild(row);
        });
    }

    function renderGroceries() {
        const items = load(KEYS.groceries);
        $("groceryResults").replaceChildren();

        if (!items.length) {
            addText($("groceryResults"), "div", "empty-message", "Your grocery list is empty.");
            return;
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "d-flex justify-content-between align-items-center border-bottom py-2 gap-2";

            const left = document.createElement("div");
            const check = document.createElement("input");

            check.type = "checkbox";
            check.checked = !!item.purchased;
            check.className = "form-check-input me-2";

            check.addEventListener("change", () => {
                if (!requireLogin()) {
                    check.checked = !!item.purchased;
                    return;
                }

                item.purchased = check.checked;
                save(KEYS.groceries, items);
                renderAll();
            });

            left.appendChild(check);

            const label = document.createElement("span");
            label.textContent =
                item.name + " " + (item.quantity || "") +
                (item.cost ? " — " + money(item.cost) : "");

            if (item.purchased) label.style.textDecoration = "line-through";

            left.appendChild(label);
            row.appendChild(left);

            row.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                if (!requireLogin()) return;
                save(KEYS.groceries, items.filter(x => x.id !== item.id));
                renderAll();
            }));

            $("groceryResults").appendChild(row);
        });
    }

    $("groceryForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.groceries);

        items.push({
            id: makeId(),
            name: $("groceryName").value.trim(),
            quantity: $("groceryQuantity").value.trim(),
            cost: $("groceryCost").value,
            purchased: false
        });

        save(KEYS.groceries, items);
        $("groceryForm").reset();
        renderAll();
    });

    $("clearPurchased").addEventListener("click", () => {
        if (!requireLogin()) return;
        save(KEYS.groceries, load(KEYS.groceries).filter(x => !x.purchased));
        renderAll();
    });

    $("addGroceriesFromMeals").addEventListener("click", () => {
        if (!requireLogin()) return;

        const date = $("filterDate").value;
        const meals = getMeals().filter(m => !date || m.date === date);
        const items = load(KEYS.groceries);

        meals.forEach(meal => {
            parseIngredients(
                [meal.actualIngredients, meal.additionalIngredients]
                    .filter(Boolean)
                    .join("\n")
            ).forEach(item => {
                items.push({
                    id: makeId(),
                    name: item.name,
                    quantity: item.quantity + " " + item.unit,
                    cost: "",
                    purchased: false
                });
            });
        });

        save(KEYS.groceries, items);
        renderAll();
        alert("Actual ingredient entries added to your shopping list. Please review for duplicates.");
    });

    // -----------------------------------------------------
    // FILTERS AND FAVORITES
    // -----------------------------------------------------

    $("filterDate").addEventListener("change", renderMeals);
    $("searchMeal").addEventListener("input", renderMeals);
    $("filterCategory").addEventListener("change", renderMeals);

    $("showAllMeals").addEventListener("click", () => {
        $("filterDate").value = "";
        $("filterCategory").value = "";
        $("searchMeal").value = "";
        $("showFavorites").dataset.active = "false";
        $("showFavorites").textContent = "Show Favorites";
        renderMeals();
    });

    $("showFavorites").addEventListener("click", () => {
        const active = $("showFavorites").dataset.active !== "true";
        $("showFavorites").dataset.active = String(active);
        $("showFavorites").textContent = active ? "Show All Meals" : "Show Favorites";
        renderMeals();
    });

    // -----------------------------------------------------
    // WEEKLY CALENDAR
    // -----------------------------------------------------

    function dateRange(start, end) {
        if (start && end && start > end) {
            alert("End date must not be earlier than start date.");
            return false;
        }
        return true;
    }

    function renderWeekly() {
        const start = $("weekStart").value || today();
        const end = $("weekEnd").value || start;

        if (!dateRange(start, end)) return;

        const root = $("weeklyCalendar");
        root.replaceChildren();

        const meals = getMeals()
            .filter(m => m.date >= start && m.date <= end)
            .sort((a, b) =>
                (a.date || "").localeCompare(b.date || "") ||
                (a.time || "").localeCompare(b.time || "")
            );

        let cursor = new Date(start + "T12:00:00");
        const last = new Date(end + "T12:00:00");
        let count = 0;

        while (cursor <= last && count < 93) {
            const iso = [
                cursor.getFullYear(),
                String(cursor.getMonth() + 1).padStart(2, "0"),
                String(cursor.getDate()).padStart(2, "0")
            ].join("-");

            const col = document.createElement("div");
            col.className = "col-xl-3 col-md-4 col-sm-6";

            const box = document.createElement("div");
            box.className = "week-day";

            addText(
                box,
                "strong",
                "",
                cursor.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric"
                })
            );

            const dayMeals = meals.filter(m => m.date === iso);

            if (!dayMeals.length) {
                addText(box, "div", "small-muted mt-2", "No meals planned");
            }

            dayMeals.forEach(m => {
                addText(
                    box,
                    "div",
                    "week-meal",
                    (m.time ? m.time + " · " : "") +
                    (m.meal || m.category) + ": " +
                    m.name + " (" + (m.status || "Planned") + ")"
                );
            });

            col.appendChild(box);
            root.appendChild(col);

            cursor.setDate(cursor.getDate() + 1);
            count++;
        }

        if (count >= 93) {
            addText(root, "p", "text-warning", "Showing the first 93 days only.");
        }
    }

    $("weekStart").addEventListener("change", renderWeekly);
    $("weekEnd").addEventListener("change", renderWeekly);

    $("printWeekly").addEventListener("click", () => {
        const start = $("weekStart").value;
        const end = $("weekEnd").value;

        if (!dateRange(start, end)) return;

        const meals = getMeals()
            .filter(m => m.date >= start && m.date <= end)
            .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

        const grouped = {};
        meals.forEach(m => (grouped[m.date] ??= []).push(m));

        const days = Object.keys(grouped).sort().map(date =>
            `<div class="weekly-print-day"><strong>${escapeHTML(date)}</strong>` +
            grouped[date].map(m =>
                `<div>${escapeHTML(m.time || "")} ${m.time ? "— " : ""}` +
                `${escapeHTML(m.meal || m.category || "Meal")}: ` +
                `${escapeHTML(m.name || "")} (${escapeHTML(m.status || "Planned")})</div>`
            ).join("") +
            "</div>"
        ).join("");

        $("weeklyPrint").innerHTML =
            patientPrintHeader() +
            `<div class="weekly-print-period">${escapeHTML(start)} to ${escapeHTML(end)}</div>` +
            (days || "<p>No meals planned for this period.</p>");

        printElement("weeklyPrint", "weeklySection");
    });

    // -----------------------------------------------------
    // NUTRITION SUMMARY
    // -----------------------------------------------------

    function renderNutrition() {
        const start = $("nutritionStart").value;
        const end = $("nutritionEnd").value;

        if (!dateRange(start, end)) return;

        const meals = getMeals().filter(m =>
            (!start || m.date >= start) &&
            (!end || m.date <= end)
        );

        const labels = {
            calories: "Calories (kcal)",
            protein: "Protein (g)",
            carbs: "Carbohydrates (g)",
            fat: "Fat (g)",
            sodium: "Sodium (mg)",
            potassium: "Potassium (mg)",
            phosphorus: "Phosphorus (mg)",
            fiber: "Fiber (g)"
        };

        $("nutritionResults").replaceChildren();

        Object.keys(labels).forEach(key => {
            const total = meals.reduce(
                (sum, meal) => sum + Number((meal.nutrition || {})[key] || 0),
                0
            );

            const tr = document.createElement("tr");
            addText(tr, "td", "", labels[key]);
            addText(
                tr,
                "td",
                "",
                total.toLocaleString("en-PH", { maximumFractionDigits: 2 })
            );

            $("nutritionResults").appendChild(tr);
        });
    }

    $("nutritionStart").addEventListener("change", renderNutrition);
    $("nutritionEnd").addEventListener("change", renderNutrition);

    $("printNutrition").addEventListener("click", () => {
        renderNutrition();

        const rows = [...$("nutritionResults").rows].map(row =>
            `<tr><td>${escapeHTML(row.cells[0].textContent)}</td>` +
            `<td>${escapeHTML(row.cells[1].textContent)}</td></tr>`
        ).join("");

        $("nutritionPrint").innerHTML =
            patientPrintHeader() +
            `<p>Period: ${escapeHTML($("nutritionStart").value || "All dates")} to ` +
            `${escapeHTML($("nutritionEnd").value || "Present")}</p>` +
            `<table><thead><tr><th>Nutrient</th><th>Total</th></tr></thead>` +
            `<tbody>${rows}</tbody></table>`;

        printElement("nutritionPrint", "nutritionSection");
    });

    // -----------------------------------------------------
    // FOOD INTAKE LOG
    // -----------------------------------------------------

    function renderFoodLogs() {
        const items = load(KEYS.food);
        $("foodLogResults").replaceChildren();

        if (!items.length) {
            addText($("foodLogResults"), "div", "empty-message", "No food intake recorded.");
        }

        items.slice()
            .sort((a, b) =>
                (b.date || "").localeCompare(a.date || "") ||
                (b.time || "").localeCompare(a.time || "")
            )
            .forEach(item => {
                const row = document.createElement("div");
                row.className = "d-flex justify-content-between border-bottom py-2 gap-2";

                addText(
                    row,
                    "div",
                    "",
                    "(" + item.date + (item.time ? " " + item.time : "") + ") " +
                    item.category + ": " + item.name
                );

                row.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                    if (!requireLogin()) return;
                    save(KEYS.food, items.filter(x => x.id !== item.id));
                    renderAll();
                }));

                $("foodLogResults").appendChild(row);
            });
    }

    $("foodLogForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.food);

        items.push({
            id: makeId(),
            date: $("foodLogDate").value,
            time: $("foodLogTime").value,
            category: $("foodLogCategory").value,
            name: $("foodLogName").value.trim()
        });

        save(KEYS.food, items);
        $("foodLogName").value = "";
        renderAll();
    });

    // -----------------------------------------------------
    // FLUID LOG
    // -----------------------------------------------------

    function renderFluids() {
        const items = load(KEYS.fluid);
        $("fluidResults").replaceChildren();

        const grouped = {};

        items.forEach(x => {
            grouped[x.date] = (grouped[x.date] || 0) + Number(x.amount || 0);
        });

        Object.keys(grouped).sort().reverse().forEach(date => {
            const row = document.createElement("div");
            row.className = "border-bottom py-2";

            addText(row, "strong", "", date + " — " + grouped[date] + " mL");

            items.filter(x => x.date === date).forEach(x => {
                const entry = document.createElement("div");
                entry.className = "d-flex justify-content-between align-items-center";
                addText(entry, "span", "small-muted", x.amount + " mL");

                entry.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                    if (!requireLogin()) return;
                    save(KEYS.fluid, items.filter(y => y.id !== x.id));
                    renderAll();
                }));

                row.appendChild(entry);
            });

            $("fluidResults").appendChild(row);
        });

        if (!items.length) {
            addText($("fluidResults"), "div", "empty-message", "No fluid intake recorded.");
        }
    }

    $("fluidForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.fluid);

        items.push({
            id: makeId(),
            date: $("fluidDate").value,
            time: $("fluidTime").value,
            amount: Number($("fluidAmount").value)
        });

        save(KEYS.fluid, items);
        $("fluidAmount").value = "";
        $("fluidTime").value = new Date().toTimeString().slice(0, 5);
        renderAll();
    });

    // -----------------------------------------------------
    // DOCTOR'S REPORT
    // -----------------------------------------------------

    function inRange(date, start, end) {
        return (!start || date >= start) && (!end || date <= end);
    }

    function generateReport() {
        const start = $("reportStart").value;
        const end = $("reportEnd").value;

        if (!dateRange(start, end)) return "";

        const meals = getMeals().filter(m => inRange(m.date || "", start, end));
        const foods = load(KEYS.food).filter(x => inRange(x.date || "", start, end));
        const fluids = load(KEYS.fluid).filter(x => inRange(x.date || "", start, end));

        const root = $("doctorReport");
        root.replaceChildren();

        addText(root, "h4", "text-success", "Life With Hope — Meal Plan Report");

        addText(
            root,
            "p",
            "",
            "Patient: " + ($("patientName").value || "Not specified") +
            " | Age: " + ($("patientAge").value || "Not specified")
        );

        addText(
            root,
            "p",
            "",
            "Healthcare Provider: " + ($("doctorName").value || "Not specified")
        );

        addText(root, "p", "", "Period: " + (start || "Beginning") + " to " + (end || "Present"));
        addText(root, "h5", "mt-3", "Meal Plans (" + meals.length + ")");

        meals.forEach(m => {
            addText(
                root,
                "p",
                "",
                m.date + " " + (m.time || "") + " | " +
                (m.meal || m.category) + ": " + m.name +
                " — " + (m.status || "Planned") +
                " — Actual ingredients: " + (m.actualIngredients || "Not recorded")
            );
        });

        addText(root, "h5", "mt-3", "Actual Food Intake (" + foods.length + ")");

        foods.forEach(x => {
            addText(root, "p", "", x.date + " " + (x.time || "") + " | " + x.category + ": " + x.name);
        });

        addText(root, "h5", "mt-3", "Fluid Intake");

        const totals = {};
        fluids.forEach(x => {
            totals[x.date] = (totals[x.date] || 0) + Number(x.amount || 0);
        });

        Object.keys(totals).sort().forEach(date => {
            addText(root, "p", "", date + ": " + totals[date] + " mL");
        });

        if (!meals.length && !foods.length && !fluids.length) {
            addText(root, "p", "text-muted", "No records found for the selected date range.");
        }

        addText(
            root,
            "p",
            "small-muted mt-4",
            "This report is a record of entries provided by the user. It is not a medical assessment or a prescribed diet plan."
        );

        return root.innerHTML;
    }

    $("generateReport").addEventListener("click", generateReport);

    $("printReport").addEventListener("click", () => {
        $("reportPrint").innerHTML = patientPrintHeader() + generateReport();
        printElement("reportPrint", "reportSection");
    });

    // -----------------------------------------------------
    // FAVORITES AND TEMPLATES
    // -----------------------------------------------------

    function renderFavorites() {
        const root = $("favoriteResults");
        root.replaceChildren();

        const favorites = getMeals().filter(m => m.favorite);

        if (!favorites.length) {
            addText(root, "div", "empty-message", "No favorite meals yet.");
        }

        favorites.forEach(meal => {
            const row = document.createElement("div");
            row.className = "d-flex justify-content-between border-bottom py-2";

            addText(row, "div", "", "★ " + meal.name);
            row.appendChild(button("Use", "btn btn-outline-success btn-sm", () => useTemplate(meal)));

            root.appendChild(row);
        });
    }

    function getFormMeal() {
        const nutrition = {};

        ["calories", "protein", "carbs", "fat", "sodium", "potassium", "phosphorus", "fiber"]
            .forEach(k => nutrition[k] = $(k).value);

        return {
            name: $("mealName").value.trim(),
            meal: $("mealCategory").value,
            category: $("mealCategory").value,
            time: $("mealTime").value,
            servingSize: $("servingSize").value,
            cost: $("mealCost").value,
            ingredients: $("mealIngredients").value,
            actualIngredients: $("actualIngredients").value,
            additionalIngredients: $("additionalIngredients").value,
            cookingNotes: $("cookingNotes").value,
            nutrition
        };
    }

    function renderTemplates() {
        const root = $("templateResults");
        const templates = load(KEYS.templates);

        root.replaceChildren();

        if (!templates.length) {
            addText(root, "div", "empty-message", "No meal templates saved.");
        }

        templates.forEach(template => {
            const row = document.createElement("div");
            row.className = "d-flex justify-content-between border-bottom py-2";

            addText(row, "div", "", template.name);

            const actions = document.createElement("div");
            actions.className = "d-flex gap-2";

            actions.append(
                button("Use", "btn btn-outline-success btn-sm", () => useTemplate(template)),
                button("Delete", "btn btn-outline-danger btn-sm", () => {
                    if (!requireLogin()) return;
                    save(KEYS.templates, templates.filter(x => x.id !== template.id));
                    renderAll();
                })
            );

            row.appendChild(actions);
            root.appendChild(row);
        });
    }

    $("saveTemplate").addEventListener("click", () => {
        if (!requireLogin()) return;

        if (!$("mealName").value.trim()) {
            alert("Enter a meal name first.");
            return;
        }

        const templates = load(KEYS.templates);

        templates.push({
            ...getFormMeal(),
            id: makeId(),
            name: $("mealName").value.trim()
        });

        save(KEYS.templates, templates);
        renderAll();
        alert("Meal template saved.");
    });

    // -----------------------------------------------------
    // SUBSTITUTION NOTES
    // -----------------------------------------------------

    function renderSubstitutions() {
        const items = load(KEYS.substitutions);
        $("substitutionResults").replaceChildren();

        if (!items.length) {
            addText($("substitutionResults"), "div", "empty-message", "No substitution notes saved.");
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "border-bottom py-2";

            addText(row, "div", "", item.original + " → " + item.alternative);

            row.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                if (!requireLogin()) return;
                save(KEYS.substitutions, items.filter(x => x.id !== item.id));
                renderAll();
            }));

            $("substitutionResults").appendChild(row);
        });
    }

    $("substitutionForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.substitutions);

        items.push({
            id: makeId(),
            original: $("subOriginal").value.trim(),
            alternative: $("subAlternative").value.trim()
        });

        save(KEYS.substitutions, items);
        $("substitutionForm").reset();
        renderAll();
    });

    // -----------------------------------------------------
    // REMINDERS
    // -----------------------------------------------------

    function renderReminders() {
        const items = load(KEYS.reminders);
        $("reminderResults").replaceChildren();

        if (!items.length) {
            addText($("reminderResults"), "div", "empty-message", "No reminders set.");
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "d-flex justify-content-between border-bottom py-2";

            addText(row, "div", "", item.time + " — " + item.category + ": " + item.name);

            row.appendChild(button("Delete", "btn btn-outline-danger btn-sm", () => {
                if (!requireLogin()) return;
                save(KEYS.reminders, items.filter(x => x.id !== item.id));
                renderAll();
            }));

            $("reminderResults").appendChild(row);
        });
    }

    $("reminderForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!requireLogin()) return;

        const items = load(KEYS.reminders);

        items.push({
            id: makeId(),
            name: $("reminderName").value.trim(),
            time: $("reminderTime").value,
            category: $("reminderCategory").value,
            notifiedDate: ""
        });

        save(KEYS.reminders, items);
        $("reminderForm").reset();
        renderAll();
    });

    function checkReminders() {
        if (guestMode) return;

        const items = load(KEYS.reminders);
        const now = new Date();
        const time =
            String(now.getHours()).padStart(2, "0") + ":" +
            String(now.getMinutes()).padStart(2, "0");

        let changed = false;

        items.forEach(item => {
            if (item.time === time && item.notifiedDate !== today()) {
                alert("Meal Reminder: " + item.category + " — " + item.name);
                item.notifiedDate = today();
                changed = true;
            }
        });

        if (changed) save(KEYS.reminders, items);
    }

    // -----------------------------------------------------
    // BUDGET
    // -----------------------------------------------------

    function renderBudget() {
        const total = getMeals().reduce((sum, m) => sum + Number(m.cost || 0), 0);

        $("totalMealCost").value = money(total);

        const budget = Number($("weeklyBudget").value || 0);

        $("budgetMessage").textContent = budget > 0
            ? total > budget
                ? "Your planned meal costs are over the entered budget by " + money(total - budget)
                : "Remaining budget: " + money(budget - total)
            : "Enter a weekly budget to compare your planned meal costs.";
    }

    $("weeklyBudget").addEventListener("input", () => {
        if (!requireLogin()) {
            $("weeklyBudget").value = getStorage("lifeWithHopeWeeklyBudget") || "";
            return;
        }

        setStorage("lifeWithHopeWeeklyBudget", $("weeklyBudget").value);
        renderBudget();
    });

    // -----------------------------------------------------
    // MEAL HISTORY
    // -----------------------------------------------------

    function renderHistory() {
        const root = $("historyResults");
        root.replaceChildren();

        const records = [];

        getMeals().forEach(m => records.push({
            date: m.date || "",
            time: m.time || "",
            category: "Other",
            description:
                "Planned Meal — " + (m.meal || m.category || "Meal") +
                ": " + m.name + " (" + (m.status || "Planned") + ")"
        }));

        load(KEYS.food).forEach(f => records.push({
            date: f.date || "",
            time: f.time || "",
            category: "Other",
            description: "Food Log — " + f.name + " (" + (f.category || "Food") + ")"
        }));

        load(KEYS.fluid).forEach(w => records.push({
            date: w.date || "",
            time: w.time || "",
            category: "Other",
            description: "Water & Fluid Log — " + Number(w.amount || 0) + " mL"
        }));

        records.sort((a, b) =>
            (b.date || "").localeCompare(a.date || "") ||
            (b.time || "").localeCompare(a.time || "")
        );

        if (!records.length) {
            addText(root, "div", "empty-message", "No meal history available.");
        }

        records.forEach(record => {
            addText(
                root,
                "div",
                "border-bottom py-2",
                (record.date || "No date") +
                (record.time ? " | " + record.time : "") +
                " — " + record.category + ": " + record.description
            );
        });
    }

    // -----------------------------------------------------
    // PRINTING
    // -----------------------------------------------------

    function patientPrintHeader() {
        return `<div class="print-patient"><strong>Patient:</strong> ` +
            `${escapeHTML($("patientName").value || "Not specified")} &nbsp; | &nbsp; ` +
            `<strong>Age:</strong> ${escapeHTML($("patientAge").value || "Not specified")}</div>`;
    }

    function printElement(id, section) {
        showSection(section);
        document.querySelectorAll(".feature-section").forEach(s => s.classList.remove("active"));
        $(section).classList.add("active");
        window.print();
    }

    $("printMeals").addEventListener("click", () => {
        const meals = getMeals().filter(
            m => !$("filterDate").value || m.date === $("filterDate").value
        );

        if (!meals.length) {
            alert("There are no meals to print.");
            return;
        }

        $("plannerPrint").innerHTML =
            patientPrintHeader() +
            `<table><thead><tr><th>Date / Time</th><th>Meal</th><th>Food</th>` +
            `<th>Status</th><th>Ingredients</th></tr></thead><tbody>` +
            meals.map(m =>
                `<tr><td>${escapeHTML(m.date || "")} ${escapeHTML(m.time || "")}</td>` +
                `<td>${escapeHTML(m.meal || m.category || "")}</td>` +
                `<td>${escapeHTML(m.name || "")}</td>` +
                `<td>${escapeHTML(m.status || "Planned")}</td>` +
                `<td>${escapeHTML(m.actualIngredients || m.ingredients || "")}</td></tr>`
            ).join("") +
            "</tbody></table>";

        printElement("plannerPrint", "plannerSection");
    });

    // -----------------------------------------------------
    // DASHBOARD SUMMARY
    // -----------------------------------------------------

    function updateDashboard() {
        $("statMeals").textContent = getMeals().filter(
            m => (m.status || "Planned").toLowerCase() !== "completed"
        ).length;

        $("statFood").textContent = load(KEYS.food).length;

        $("statGroceries").textContent = load(KEYS.groceries).filter(
            x => !x.purchased
        ).length;

        $("statBudget").textContent = money(
            getMeals().reduce((sum, m) => sum + Number(m.cost || 0), 0)
        );
    }

    // -----------------------------------------------------
    // RENDER EVERYTHING
    // -----------------------------------------------------

    function renderAll() {
        renderMeals();
        renderWeekly();
        renderNutrition();
        renderInventory();
        renderGroceries();
        renderFoodLogs();
        renderFluids();
        renderFavorites();
        renderTemplates();
        renderSubstitutions();
        renderReminders();
        renderBudget();
        renderHistory();
        updateDashboard();
    }

    // -----------------------------------------------------
    // CROSS-PAGE REFRESH
    // -----------------------------------------------------

    window.addEventListener("storage", event => {
        const prefix = currentUser
            ? cachePrefix()
            : "lwh_meal_guest_";

        if (!event.key || event.key.startsWith(prefix)) {
            renderAll();
        }
    });

    window.addEventListener("focus", renderAll);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) renderAll();
    });

    // -----------------------------------------------------
    // INITIAL VALUES
    // -----------------------------------------------------

    $("mealDate").value = today();
    $("filterDate").value = today();
    $("weekStart").value = today();
    $("weekEnd").value = today();
    $("nutritionStart").value = today();
    $("nutritionEnd").value = today();
    $("foodLogDate").value = today();
    $("foodLogTime").value = new Date().toTimeString().slice(0, 5);
    $("fluidDate").value = today();
    $("fluidTime").value = new Date().toTimeString().slice(0, 5);
    $("reportStart").value = today();
    $("reportEnd").value = today();

    $("weeklyBudget").value = getStorage("lifeWithHopeWeeklyBudget") || "";

    renderAll();

    setInterval(checkReminders, 30000);

    // Save any pending cloud changes when leaving the page.
    window.addEventListener("beforeunload", () => {
        if (!guestMode && currentUser && cloudReady) {
            const payload = {
                user_id: currentUser.id,
                data: collectCloudData(),
                updated_at: new Date().toISOString()
            };

            // Best-effort final save; normal saves use the queued upsert.
            supabase
                .from("meal_planner_data")
                .upsert(payload, { onConflict: "user_id" });
        }
    });
});
