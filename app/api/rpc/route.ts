import * as repository from "@/lib/server/repository"
import { getSession } from "@/lib/server/auth"
import type { PanelSession } from "@/lib/types"

export const runtime = "nodejs"

const actions = {
  listAllServices: repository.listAllServices,
  listServices: repository.listServices,
  createService: repository.createService,
  updateService: repository.updateService,
  setServiceActive: repository.setServiceActive,
  deleteService: repository.deleteService,
  listAllTherapists: repository.listAllTherapists,
  listTherapists: repository.listTherapists,
  createTherapist: repository.createTherapist,
  updateTherapist: repository.updateTherapist,
  setTherapistActive: repository.setTherapistActive,
  deleteTherapist: repository.deleteTherapist,
  listCustomers: repository.listCustomers,
  listAllCustomers: repository.listAllCustomers,
  updateCustomer: repository.updateCustomer,
  searchCustomers: repository.searchCustomers,
  createBooking: repository.createBooking,
  updateAppointment: repository.updateAppointment,
  listForRange: repository.listForRange,
  listBookingSessions: repository.listBookingSessions,
  listCustomerAppointments: repository.listCustomerAppointments,
  listAllAppointments: repository.listAllAppointments,
  setAppointmentStatus: repository.setAppointmentStatus,
  deleteAppointment: repository.deleteAppointment,
  completeDayAppointments: repository.completeDayAppointments,
  reopenDayAppointments: repository.reopenDayAppointments,
  deleteCustomer: repository.deleteCustomer,
  getLandingPageSettings: repository.getLandingPageSettings,
  saveLandingPageSettings: repository.saveLandingPageSettings,
}

type ActionName = keyof typeof actions

export async function POST(request: Request) {
  try {
    const session = await getSession()

    if (!session) {
      return Response.json(
        { error: "برای ادامه باید وارد حساب خود شوید." },
        { status: 401 }
      )
    }

    const body = (await request.json().catch(() => null)) as {
      action?: unknown
      args?: unknown
    } | null

    if (
      !body ||
      typeof body.action !== "string" ||
      !(body.action in actions) ||
      (body.args !== undefined && !Array.isArray(body.args))
    ) {
      return Response.json(
        { error: "درخواست نامعتبر است." },
        { status: 400 }
      )
    }

    const handler = actions[body.action as ActionName] as (
      session: PanelSession,
      ...args: unknown[]
    ) => Promise<unknown>

    const result = await handler(session, ...(body.args ?? []))

    return Response.json({ result })
  } catch (error) {
    if (error instanceof Error && error.name === "SqliteError") {
      console.error("Database error while handling RPC request:", error)

      return Response.json(
        { error: "خطای داخلی پایگاه داده رخ داد." },
        { status: 500 }
      )
    }

    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "خطای ناشناخته رخ داد.",
      },
      { status: 400 }
    )
  }
}
