import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "../lib/supabase";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { LoginInput } from "../lib/schema";

type LoginForm = z.infer<typeof LoginInput>;

export default function Login() {
  const nav = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(LoginInput),
    defaultValues: { email: "", password: "" },
  });

  async function doAuth(mode: "signup" | "login", data: LoginForm) {
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({ email: data.email, password: data.password });
      if (error) return setError("root", { message: error.message });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
      if (error) return setError("root", { message: error.message });
    }
    nav("/builder");
  }

  return (
    <div className="screen">
      <div className="screen__inner">
        <form
          className="card"
          style={{ marginTop: "min(10vh, 48px)" }}
          onSubmit={(e) => {
            const mode = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-mode") === "login" ? "login" : "signup";
            handleSubmit((data) => doAuth(mode, data))(e);
          }}
        >
          <h1 className="screen__title" style={{ marginBottom: 24 }}>Welcome</h1>
          <p style={{ opacity: 0.8, marginBottom: 24 }}>Sign in or create an account to build decks.</p>

          <div className="form-group">
            <label className="label" htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              data-testid="email"
              type="email"
              placeholder="you@example.com"
              {...register("email")}
            />
            {errors.email && <p className="error-message" role="alert">{errors.email.message}</p>}
          </div>
          <div className="form-group">
            <label className="label" htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              data-testid="password"
              type="password"
              placeholder="••••••••"
              {...register("password")}
            />
            {errors.password && <p className="error-message" role="alert">{errors.password.message}</p>}
          </div>

          <div className="actions" style={{ marginTop: 24 }}>
            <button
              type="submit"
              className="btn btn--primary"
              data-testid="signup"
              data-mode="signup"
            >
              Sign up
            </button>
            <button
              type="submit"
              className="btn btn--secondary"
              data-testid="login"
              data-mode="login"
            >
              Login
            </button>
          </div>

          {errors.root && <p className="error-message" role="alert">{errors.root.message}</p>}
        </form>
      </div>
    </div>
  );
}
