import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Plus, Save, Trash2, Images, Image as ImageIcon } from "lucide-react";

const CARD = "rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const LABEL = "mb-1 block text-sm font-medium text-slate-700";
const INPUT =
    "block w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm";
const COLOR = "block h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1";
const BTN_PRIMARY =
    "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50";
const BTN_DANGER =
    "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50";

export default function AdminHero() {
    const [slides, setSlides] = useState([]);
    const [newSlide, setNewSlide] = useState({
        image_url: "",
        title: "",
        subtitle: "",
        title_effect: "fade-right",
        subtitle_effect: "fade-left",
        text_position: "center",
        title_font_size: "text-2xl",
        subtitle_font_size: "text-xl",
        title_color: "#ffffff",
        subtitle_color: "#ffffff",
        slide_duration: 5,
    });

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const { getToken } = useAuth();

    const fetchSlides = async () => {
        try {
            const res = await fetch(`${backendUrl}/api/hero`);
            const data = await res.json();
            setSlides(data);
        } catch (error) {
            console.error("Error al obtener slides:", error);
        }
    };

    const handleAddSlide = async () => {
        if (!newSlide.image_url.trim()) {
            alert("Por favor ingresa la URL de la imagen.");
            return;
        }

        try {
            const token = getToken();
            await fetch(`${backendUrl}/api/hero`, {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(newSlide),
            });

            setNewSlide({
                image_url: "",
                title: "",
                subtitle: "",
                title_effect: "fade-right",
                subtitle_effect: "fade-left",
                text_position: "center",
                title_font_size: "text-2xl",
                subtitle_font_size: "text-xl",
                title_color: "#ffffff",
                subtitle_color: "#ffffff",
                slide_duration: 5,
            });

            fetchSlides();
            alert("Slide agregado exitosamente");
        } catch (error) {
            console.error("Error al agregar slide:", error);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("¿Estás seguro de eliminar este slide?")) return;
        try {
            const token = getToken();
            await fetch(`${backendUrl}/api/hero/${id}`, { 
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });
            fetchSlides();
            alert("Slide eliminado correctamente");
        } catch (error) {
            console.error("Error al eliminar slide:", error);
        }
    };

    const handleUpdate = async (slide) => {
        try {
            const token = getToken();
            await fetch(`${backendUrl}/api/hero/${slide.id}`, {
                method: "PUT",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    title: slide.title,
                    subtitle: slide.subtitle,
                    title_effect: slide.title_effect,
                    subtitle_effect: slide.subtitle_effect,
                    font_size_title: slide.font_size_title,
                    font_size_subtitle: slide.font_size_subtitle,
                    color_title: slide.color_title,
                    color_subtitle: slide.color_subtitle,
                    slide_duration: slide.slide_duration,
                }),
            });
            fetchSlides();
            alert("Cambios guardados correctamente");
        } catch (error) {
            console.error("Error al guardar cambios:", error);
        }
    };

    useEffect(() => {
        fetchSlides();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const updateSlide = (id, field, value) =>
        setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)));

    return (
        <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
            {/* Formulario nuevo slide */}
            <section className={CARD}>
                <div className="mb-4 flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Plus size={18} />
                    </span>
                    <div>
                        <h2 className="text-base font-semibold text-slate-800">Nuevo slide</h2>
                        <p className="text-xs text-slate-500">Imagen, textos y animaciones de la portada</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                        <label className={LABEL}>URL de la imagen *</label>
                        <input
                            type="text"
                            placeholder="https://..."
                            value={newSlide.image_url}
                            onChange={(e) => setNewSlide({ ...newSlide, image_url: e.target.value })}
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label className={LABEL}>Título</label>
                        <input
                            type="text"
                            placeholder="Título"
                            value={newSlide.title}
                            onChange={(e) => setNewSlide({ ...newSlide, title: e.target.value })}
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label className={LABEL}>Subtítulo</label>
                        <input
                            type="text"
                            placeholder="Subtítulo"
                            value={newSlide.subtitle}
                            onChange={(e) => setNewSlide({ ...newSlide, subtitle: e.target.value })}
                            className={INPUT}
                        />
                    </div>
                </div>

                <h3 className="mt-6 mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Animación y estilo</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                        <label className={LABEL}>Efecto del Título</label>
                        <select
                            className={INPUT}
                            value={newSlide.title_effect}
                            onChange={(e) => setNewSlide({ ...newSlide, title_effect: e.target.value })}
                        >
                            <option value="fade-right">Desde la derecha</option>
                            <option value="fade-left">Desde la izquierda</option>
                            <option value="fade-up">Desde abajo</option>
                            <option value="fade-down">Desde arriba</option>
                        </select>
                    </div>

                    <div>
                        <label className={LABEL}>Efecto del Subtítulo</label>
                        <select
                            className={INPUT}
                            value={newSlide.subtitle_effect}
                            onChange={(e) => setNewSlide({ ...newSlide, subtitle_effect: e.target.value })}
                        >
                            <option value="fade-left">Desde la izquierda</option>
                            <option value="fade-right">Desde la derecha</option>
                            <option value="fade-up">Desde abajo</option>
                            <option value="fade-down">Desde arriba</option>
                        </select>
                    </div>

                    <div>
                        <label className={LABEL}>Posición del Texto</label>
                        <select
                            className={INPUT}
                            value={newSlide.text_position}
                            onChange={(e) => setNewSlide({ ...newSlide, text_position: e.target.value })}
                        >
                            <option value="center">Centro</option>
                            <option value="top">Arriba</option>
                            <option value="bottom">Abajo</option>
                            <option value="left">Izquierda</option>
                            <option value="right">Derecha</option>
                        </select>
                    </div>

                    <div>
                        <label className={LABEL}>Tamaño fuente título</label>
                        <select
                            className={INPUT}
                            value={newSlide.title_font_size}
                            onChange={(e) => setNewSlide({ ...newSlide, title_font_size: e.target.value })}
                        >
                            <option value="text-lg">Pequeña</option>
                            <option value="text-2xl">Mediana</option>
                            <option value="text-4xl">Grande</option>
                            <option value="text-6xl">Extra grande</option>
                        </select>
                    </div>
                    <div>
                        <label className={LABEL}>Tamaño fuente subtítulo</label>
                        <select
                            className={INPUT}
                            value={newSlide.subtitle_font_size}
                            onChange={(e) => setNewSlide({ ...newSlide, subtitle_font_size: e.target.value })}
                        >
                            <option value="text-md">Pequeña</option>
                            <option value="text-lg">Mediana</option>
                            <option value="text-xl">Grande</option>
                        </select>
                    </div>
                    <div>
                        <label className={LABEL}>Duración entre slides (segundos)</label>
                        <input
                            type="number"
                            className={INPUT}
                            min="1"
                            value={newSlide.slide_duration}
                            onChange={(e) => setNewSlide({ ...newSlide, slide_duration: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={LABEL}>Color del Título</label>
                        <input
                            type="color"
                            className={COLOR}
                            value={newSlide.title_color}
                            onChange={(e) => setNewSlide({ ...newSlide, title_color: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={LABEL}>Color del Subtítulo</label>
                        <input
                            type="color"
                            className={COLOR}
                            value={newSlide.subtitle_color}
                            onChange={(e) => setNewSlide({ ...newSlide, subtitle_color: e.target.value })}
                        />
                    </div>
                </div>

                <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                    <button onClick={handleAddSlide} className={`${BTN_PRIMARY} w-full sm:w-auto`}>
                        <Plus size={16} /> Agregar Slide
                    </button>
                </div>
            </section>

            {/* Lista de slides */}
            <section>
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-slate-800">
                        <Images size={18} className="text-indigo-600" /> Slides publicados
                    </h2>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                        {slides.length}
                    </span>
                </div>

                {slides.length === 0 ? (
                    <div className={`${CARD} text-center text-sm text-slate-500`}>
                        Aún no hay slides. Agrega el primero con el formulario de arriba.
                    </div>
                ) : (
                    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {slides.map((slide) => (
                            <li key={slide.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                <div className="relative aspect-video w-full bg-slate-100">
                                    {slide.image_url ? (
                                        <img src={slide.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center text-slate-300">
                                            <ImageIcon size={36} />
                                        </div>
                                    )}
                                </div>
                                {slide.image_url && (
                                    <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-400 break-all">{slide.image_url}</p>
                                )}

                                <div className="flex flex-1 flex-col gap-4 p-4">
                                    <div className="space-y-3">
                                        <div>
                                            <label className={LABEL}>Título</label>
                                            <input
                                                type="text"
                                                value={slide.title}
                                                onChange={(e) => updateSlide(slide.id, "title", e.target.value)}
                                                className={INPUT}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL}>Subtítulo</label>
                                            <input
                                                type="text"
                                                value={slide.subtitle}
                                                onChange={(e) => updateSlide(slide.id, "subtitle", e.target.value)}
                                                className={INPUT}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL}>Tamaño fuente título</label>
                                            <select
                                                value={slide.font_size_title || "text-xl"}
                                                onChange={(e) => updateSlide(slide.id, "font_size_title", e.target.value)}
                                                className={INPUT}
                                            >
                                                <option value="text-lg">Pequeña</option>
                                                <option value="text-xl">Mediana</option>
                                                <option value="text-2xl">Grande</option>
                                                <option value="text-4xl">Extra grande</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL}>Tamaño fuente subtítulo</label>
                                            <select
                                                value={slide.font_size_subtitle || "text-md"}
                                                onChange={(e) => updateSlide(slide.id, "font_size_subtitle", e.target.value)}
                                                className={INPUT}
                                            >
                                                <option value="text-md">Pequeña</option>
                                                <option value="text-lg">Mediana</option>
                                                <option value="text-xl">Grande</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL}>Color título</label>
                                            <input
                                                type="color"
                                                value={slide.color_title || "#000000"}
                                                onChange={(e) => updateSlide(slide.id, "color_title", e.target.value)}
                                                className={COLOR}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL}>Color subtítulo</label>
                                            <input
                                                type="color"
                                                value={slide.color_subtitle || "#000000"}
                                                onChange={(e) => updateSlide(slide.id, "color_subtitle", e.target.value)}
                                                className={COLOR}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className={LABEL}>Duración (segundos)</label>
                                            <input
                                                type="number"
                                                value={slide.slide_duration || ""}
                                                onChange={(e) => updateSlide(slide.id, "slide_duration", e.target.value)}
                                                className={INPUT}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-auto flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                                        <button onClick={() => handleDelete(slide.id)} className={BTN_DANGER}>
                                            <Trash2 size={16} /> Eliminar
                                        </button>
                                        <button onClick={() => handleUpdate(slide)} className={BTN_PRIMARY}>
                                            <Save size={16} /> Guardar cambios
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
