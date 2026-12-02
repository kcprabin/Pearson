import React, { useState } from "react";
import { AxiosError } from "axios";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, EyeOff, Mail, QrCode } from "lucide-react";
import { FaGithub } from "react-icons/fa";

import { useAuth } from "../Contexts/Authcontext";

const Loginpage = () => {
  const navigateto = useNavigate();
  const [searchParams] = useSearchParams();

  const auth = useAuth();
  if (!auth) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  const { login } = auth;

  const [form, setForm] = useState({
    username: searchParams.get("username") || "",
    password: "",
  });

  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handlechange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const loginUser = async (e: React.FormEvent<HTMLFormElement>) => {
    try {
      e.preventDefault();
      setError("");

      if (form.username.trim() === "" || form.password === "") {
        setError("Username and password are required.");
        return;
      }

      const loggedInUser = await login({
        username: form.username.trim(),
        password: form.password,
      });

      if (loggedInUser) {
        navigateto("/dashboard");
      }
    } catch (error: unknown) {
      const err = error as AxiosError<{ message: string }>;
      setError(err.response?.data?.message || "Invalid username or password.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg"
      >
        <motion.h2
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-2xl font-bold text-center mb-1"
        >
          Pearson Admin Login
        </motion.h2>
        <p className="text-xs text-slate-500 text-center mb-6">
          Use the Login ID &amp; Password generated after scanning your WhatsApp QR
        </p>

        {error && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-red-500 text-sm mb-3 text-center"
          >
            {error}
          </motion.p>
        )}

        <form className="space-y-4" onSubmit={loginUser}>
          <div>
            <label className="block text-sm font-medium mb-1">Login ID / Username</label>
            <input
              type="text"
              name="username"
              value={form.username}
              placeholder="Enter generated login ID"
              onChange={handlechange}
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                placeholder="Enter temporary password"
                onChange={handlechange}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-black pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-black cursor-pointer"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="w-full py-2.5 bg-[#113b3a] text-white rounded-lg cursor-pointer font-semibold"
          >
            Sign In
          </motion.button>

          <Link
            to="/setup"
            className="w-full py-2 border border-emerald-200 bg-emerald-50/70 text-emerald-900 rounded-lg text-xs font-semibold hover:bg-emerald-100 flex items-center justify-center gap-1.5"
          >
            <QrCode size={14} />
            <span>Need to link WhatsApp? Open /setup</span>
          </Link>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 text-center space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Owned &amp; managed by Team Pearson
          </p>
          <p className="text-xs text-slate-500">
            Open source &mdash; free to use and modify.
          </p>
          <div className="pt-1 flex flex-col items-center gap-1.5 text-xs text-slate-600">
            <a
              href="mailto:kcprabin2063@gmail.com"
              className="inline-flex items-center gap-1.5 hover:text-[#113b3a] transition-colors"
            >
              <Mail size={13} />
              <span>Contact &amp; Opportunities: kcprabin2063@gmail.com</span>
            </a>
            <a
              href="https://github.com/kcprabin"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#113b3a] transition-colors"
            >
              <FaGithub size={13} />
              <span>github.com/kcprabin</span>
            </a>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Loginpage;
