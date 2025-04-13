// Text for the about Section
var about =
  "Im Ahmad Abu Shawer, a 22 year old aspiring software developer from Jenin, Palestine.\n" +
  "I enjoy Cybersecurity, Game Development, Web Application Development, Backend UNIX Shell / C & C++ scripting, and System Level Development.\n" +
  "I love creating and building new things, and I am Passionate about Software Development & Cars.\n" +
  'Check out my Github at links.txt or at the top right of the page under "/work" to see my projects!';


// JQuery Terminal Adaptation - Self Explanatory
$("terminal").terminal(
  {
    help: function () { // the help function, prints the following
      this.echo(
        'Available Commands:\n'+
        '[[;white;]help]: "Shows these commands" \n'+
        '[[;white;]clear]: "Clears Terminal" \n'+
        '[[;white;]ls]: "List Directories"\n'+
        '[[;white;]cat] [[;lightblue;]<txt>]: "View Text"\n'+
        '[[;white;]icat] [[;lightblue;]<img> <width> <height>]: "View Images"\n'
      );
    },
    ls: function () { // the ls function, prints the following
      this.echo(
        "[[b;#00ca4e;].rw] \t18:33 \t [[;white;]about_me.txt] \n" +
          "[[b;#00ca4e;].rw] \t23:45 \t [[;white;]goals.txt] \n" +
          "[[b;#00ca4e;].rw] \t23:45 \t [[;white;]hobbies.txt] \n" +
          "[[b;yellow;].iw] \t15:34 \t [[;#3a86ff;]car_s15_1.jpg] \n" +
          "[[b;yellow;].iw] \t15:34 \t [[;#3a86ff;]car_s15_2.jpg] \n" +
          "[[b;yellow;].iw] \t11:03 \t [[;#3a86ff;]car_cls63.jpg] \n" +
          "[[b;#00ca4e;].rw] \t00:57 \t [[;white;]links.txt] \n" +
          "[[b;yellow;].iw] \t10:30 \t [[;#3a86ff;]art.jpg] \n"
      );
    },
    cat: function (file) { // cat (unix command) mimicry using the terminal, prints the following according to the users argument
      if (file === "about_me.txt") {
        this.echo('[[;white;]'+about+']');
      } else if (file === "hobbies.txt") {
        this.echo( '[[;white;]'+
          "- Software Development\n"+
          "- Gaming\n"+
          "- Racing\n"+
          "- Vehicle Development & Modification\n"+
          "- Art\n"
          +']'
        );
      } else if (file === "goals.txt") {
        this.echo( '[[;white;]'+
          "- Learn IOT and Smart Home Development\n"+
          "- Explore Healthcare Smart Technology.\n"+
          "- Explore AI's effect on Cybersecurity and Personal Data.\n"+
          "- Develop a 2D City Building Game\n"+
          "- Write a bespoke Window Manager in C/C++\n"+
          "- Start a Car Cafe / Clubhouse.\n"
          + ']'
        );
      } else if (file === "links.txt") {
        this.echo(
          "- https://www.github.com/notd5a\n- https://www.github.com/notd5a-alt\n- https://www.instagram.com/not.s15/\n"
        );
      } else {
        this.echo("Unsupported Document");
      }
    },
    icat: function (image, width, height) { // icat (kitty terminal command) prints out images that are available in /images
      if (image === "car_s15_1.jpg") {
        const img = $(
          '<img src="images/image1.jpg" style="width: ' +
            width +
            "px; height: " +
            height +
            'px;">'
        );
        this.echo(img);
      } else if (image === "car_s15_2.jpg") {
        const img = $(
          '<img src="images/image2.jpg" style="width: ' +
            width +
            "px; height: " +
            height +
            'px;">'
        );
        this.echo(img);
      } else if (image === "car_cls63.jpg") {
        const img = $(
          '<img src="images/cls63_1.jpg" style="width: ' +
            width +
            "px; height: " +
            height +
            'px;">'
        );
        this.echo(img);
      } else if (image === "art.jpg") {
        const img = $(
          '<img src="images/art.png" style="width: ' +
            width +
            "px; height: " +
            height +
            'px;">'
        );
        this.echo(img);
      } else {
        this.echo("No Image File Detected");
      }
    },
  },
  {
    greetings: '[[;#3a86ff;]xterm::] \nType [[;white;]help] for a list of commands', // Greeting string
    name: "js_term",
    prompt: "[[;#00ca4e;]user] in ~/ [[;#3a86ff;]$] ", // prompt string
    checkArity: true,
  }
);

// Words that i want to display in the hello element to mimic a typing animation
var words = [
    "Hello; I'm Ahmad Abu Shawer;",
    "A Student at AUS;",
    "WIP Software Developer;",
    "Located in the UAE;",
    "I Like Making things;",
    "I like cars;",
  ],
  part,
  i = 0,
  offset = 0,
  len = words.length,
  forwards = true,
  skip_count = 0,
  skip_delay = 15,
  speed = 80;

// The animation is setup here
var wordflick = function () {
  setInterval(function () {
    if (forwards) {
      if (offset >= words[i].length) {
        ++skip_count;
        if (skip_count == skip_delay) {
          forwards = false;
          skip_count = 0;
        }
      }
    } else {
      if (offset == 0) {
        forwards = true;
        i++;
        offset = 0;
        if (i >= len) {
          i = 0;
        }
      }
    }
    part = words[i].substr(0, offset);
    if (skip_count == 0) {
      if (forwards) {
        offset++;
      } else {
        offset--;
      }
    }
    $(".hello").text(part); // attach it to the hello class
  }, speed);
};

$(document).ready(function () {
  wordflick();
});

document.getElementById("email").addEventListener("click", function contactClick() { // allows the user to copy my email to their clipboard when they press the /contact directory
  var email = "ahmadabushawar21@gmail.com";
  navigator.clipboard.writeText(email);
  alert('My Email has been copied to your clipboard!');
})
