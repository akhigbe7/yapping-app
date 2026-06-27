import { useEffect, useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router";
import { supabase } from "./supabase";

export function Root() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session && !['/login', '/signup'].includes(location.pathname)) {
        navigate("/login");
      } else if (session && ['/login', '/signup'].includes(location.pathname)) {
        navigate("/");
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session && !['/login', '/signup'].includes(location.pathname)) {
        navigate("/login");
      } else if (session && ['/login', '/signup'].includes(location.pathname)) {
        navigate("/");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, location.pathname]);

  if (loading) {
    return <div className="h-screen w-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <Outlet />
    </div>
  );
}