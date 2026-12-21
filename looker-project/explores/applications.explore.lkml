include: "/views/refined/applications_rfn.view.lkml"

explore: applications {
  label: "Job Applications Pipeline"
  description: "Explore all job portal, email, and WhatsApp job applications with ATS scores and recruiter statuses."
  always_filter: {
    filters: [applications.application_date: "90 days"]
  }
}
